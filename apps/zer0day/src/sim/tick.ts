// One tick of the game: jobs progress, beds grow, cells trickle, botnets fight, prices recover.

import { ACTION_IDS, ACTIONS, type Action, type ActionId, isOnce } from "../content/actions.ts";
import { SPECS, TRICKLE_TICKS } from "../content/cells.ts";
import { BUNKS_RECRUITS, type CrewId } from "../content/crew.ts";
import { CROPS } from "../content/crops.ts";
import { DEPARTMENTS, type DepartmentId } from "../content/departments.ts";
import { FACTION_IDS, PROTECTORATE_COIN, RUN_STANDING } from "../content/factions.ts";
import { RAIDED_OUTPUT } from "../content/ops.ts";
import { MEALS } from "../content/tier-goods.ts";
import { type GameEvent, NO_EVENTS } from "./events.ts";
import { fitContracts, gainStanding } from "./factions.ts";
import { advanceBotnets, fitBotnets } from "./fight.ts";
import { LEVELS } from "./levels.ts";
import { isMasteryStep, MASTERY, POOL_SHARE } from "./mastery.ts";
import { advanceRaids } from "./raids.ts";
import { pick, random } from "./roll.ts";
import {
  bonusChance,
  FED_TICKS,
  fullOutputs,
  growthSpeed,
  inputsOf,
  lootRolls,
  masterable,
  noSpace,
  outputBoost,
  outputMultiple,
  poolCap,
  protectorate,
  replants,
  saleCoin,
  space,
  speedOf,
  traceTarget,
  yieldsOf,
} from "./rules.ts";
import type { GameState } from "./state.ts";
import { fitBeds, give, pay, store } from "./stock.ts";
import { advanceStories } from "./stories.ts";
import { TICK_MS } from "./time.ts";

export { TICK_MS } from "./time.ts";

/** Each sale of a good lowers its price by this much, down to GLUT_MAX off; it recovers one step in 5 minutes. */
export const GLUT_STEP = 0.03;
export const GLUT_MAX = 0.3;
const GLUT_RECOVERY = GLUT_STEP / 1500;

function gainXp(state: GameState, department: DepartmentId, xp: number, events: GameEvent[]): void {
  const before = state.xp[department] ?? 0;
  state.xp[department] = before + xp;
  const level = LEVELS.levelOf(before + xp);
  if (level > LEVELS.levelOf(before)) events.push({ kind: "level-up", department, level });
}

function gainMastery(state: GameState, id: ActionId, action: Action, events: GameEvent[]): void {
  const gained = action.durationMs / 1000;
  const before = state.mastery[id] ?? 0;
  state.mastery[id] = before + gained;
  const level = MASTERY.levelOf(before + gained);
  if (level > MASTERY.levelOf(before) && isMasteryStep(level)) {
    events.push({ kind: "mastery-step", action: id, level });
  }
  const pool = (state.pool[action.department] ?? 0) + gained * POOL_SHARE;
  state.pool[action.department] = Math.min(pool, poolCap(action.department));
}

/** What a full bar gives. */
function finish(state: GameState, crew: CrewId, id: ActionId, events: GameEvent[]): void {
  const action = ACTIONS[id];
  const { result } = action;
  const style = DEPARTMENTS[action.department].mastery;
  const chance = bonusChance(state, id);
  const lucky = chance > 0 && random(state) < chance;
  switch (result.kind) {
    case "items":
      for (const { item, amount } of result.outputs) {
        const made = Math.round(amount * outputMultiple(state, action, item));
        store(state, item, lucky && style === "extra-output" ? made * 2 : made);
      }
      if (lucky && style === "keep-input") {
        for (const { item, amount } of action.inputs) give(state, item, amount);
      }
      break;
    case "loot":
      for (let rolls = lootRolls(state) * (lucky ? 2 : 1); rolls > 0; rolls--) {
        const { item, amount } = pick(state, result.table);
        store(state, item, amount);
      }
      break;
    case "sale": {
      const glut = state.glut[id] ?? 0;
      const coin = saleCoin(state, action, result.coin);
      give(state, "coin", Math.round(coin * (1 - glut)) * (lucky ? 2 : 1));
      state.glut[id] = Math.min(glut + GLUT_STEP, GLUT_MAX);
      break;
    }
    case "reveal": {
      const node = traceTarget(state);
      if (node !== undefined) {
        state.revealed.push(node);
        events.push({ kind: "node-revealed", node });
      }
      break;
    }
    case "room": {
      state.rooms[result.room] = result.level;
      events.push({ kind: "room-built", room: result.room, level: result.level });
      fitBeds(state);
      fitBotnets(state);
      const recruit = result.room === "bunks" ? BUNKS_RECRUITS[result.level - 1] : undefined;
      if (recruit !== undefined && !state.crew.includes(recruit)) {
        state.crew.push(recruit);
        events.push({ kind: "crew-joined", crew: recruit });
      }
      break;
    }
    case "unlock":
      state.unlocks.push(result.unlock);
      events.push({ kind: "unlocked", unlock: result.unlock });
      break;
    default: {
      const _exhaustive: never = result;
    }
  }
  if (action.market !== undefined) gainStanding(state, action.market, RUN_STANDING, events);
  if (masterable(id)) gainMastery(state, id, action, events);
  events.push({ kind: "action-done", crew, action: id });
  gainXp(state, action.department, action.xp, events);
}

/** Beds grow on their own timers, with nobody assigned; a grown bed waits for space in the lockers. */
function grow(state: GameState, events: GameEvent[]): void {
  const step = Math.round(TICK_MS * growthSpeed(state));
  state.beds.forEach((bed, index) => {
    if (bed === null) return;
    const crop = CROPS[bed.crop];
    bed.progressMs = Math.min(bed.progressMs + step, crop.growMs);
    if (bed.progressMs < crop.growMs || space(state, crop.item) < crop.amount) return;
    store(state, crop.item, crop.amount);
    events.push({ kind: "harvested", bed: index, crop: bed.crop });
    gainXp(state, "hydroponics", crop.xp, events);
    if (replants(state) && pay(state, crop.cost)) bed.progressMs = 0;
    else state.beds[index] = null;
  });
}

/** Whether a bar can start: there is something left to chart, space for what it makes, and its inputs are taken. */
function begin(state: GameState, action: Action): boolean {
  if (action.result.kind === "reveal" && traceTarget(state) === undefined) return false;
  if (fullOutputs(state, action).length > 0) return false;
  return pay(state, inputsOf(state, action));
}

/** Cells give their yields with nobody assigned, and pause while one of them has no space; a raided one gives half. */
function trickle(state: GameState): void {
  for (const cell of state.cells) {
    if (cell.spec === null) continue;
    const made = yieldsOf(state, cell.node, cell.spec);
    if (made.length === 0) continue;
    const yields = made.map((item) => ({ item, amount: 1 }));
    if (noSpace(state, yields).length > 0) continue;
    const raided = state.raid?.node === cell.node ? RAIDED_OUTPUT : 1;
    cell.stored += (outputBoost(state, cell.node) * raided) / TRICKLE_TICKS;
    while (cell.stored >= 1) {
      cell.stored -= 1;
      for (const item of made) store(state, item, 1);
    }
  }
}

/** Each good's price climbs back from repeated sales. */
function recoverPrices(state: GameState): void {
  for (const id of ACTION_IDS) {
    const glut = state.glut[id];
    if (glut === undefined) continue;
    if (glut <= GLUT_RECOVERY) delete state.glut[id];
    else state.glut[id] = glut - GLUT_RECOVERY;
  }
}

/** Each protectorate pays its tribute: PROTECTORATE_COIN every 20 seconds. */
function tribute(state: GameState): void {
  if (state.ticks % TRICKLE_TICKS !== 0) return;
  const paying = FACTION_IDS.filter((faction) => protectorate(state, faction)).length;
  if (paying > 0) give(state, "coin", paying * PROTECTORATE_COIN);
}

/** The only function that advances a game: one fixed step of TICK_MS. Returns what happened in it. `live` is open play: only then do events arrive and raids start. */
export function tick(state: GameState, live = false): readonly GameEvent[] {
  const events: GameEvent[] = [];
  state.ticks++;
  // a copy of the roster: someone who joins in this tick starts with the next one
  for (const crew of [...state.crew]) {
    const job = state.jobs[crew];
    if (job === undefined) continue;
    const action = ACTIONS[job.action];
    if (job.phase !== "working") {
      if (begin(state, action)) job.phase = "working";
      else {
        if (job.phase === "new") events.push({ kind: "job-waiting", crew, action: job.action });
        job.phase = "waiting";
        continue;
      }
    }
    // a working crew member who is hungry eats the best meal there is
    const meal = MEALS.find(({ item }) => (state.items[item] ?? 0) >= 1);
    if ((state.fed[crew] ?? 0) === 0 && meal !== undefined) {
      give(state, meal.item, -1);
      state.fed[crew] = FED_TICKS * meal.hours;
    }
    job.progressMs += Math.round(TICK_MS * speedOf(state, crew, job.action));
    const fed = state.fed[crew] ?? 0;
    if (fed > 0) state.fed[crew] = fed - 1;

    while (job.progressMs >= action.durationMs) {
      finish(state, crew, job.action, events);
      if (isOnce(action)) {
        delete state.jobs[crew];
        break;
      }
      job.progressMs -= action.durationMs;
      if (!begin(state, action)) {
        job.progressMs = 0;
        job.phase = "waiting";
        events.push({ kind: "job-waiting", crew, action: job.action });
        break;
      }
    }
  }
  grow(state, events);
  trickle(state);
  advanceBotnets(state, events);
  advanceRaids(state, events, live);
  advanceStories(state, events, live);
  fitContracts(state);
  tribute(state);
  recoverPrices(state);
  return events.length > 0 ? events : NO_EVENTS;
}
