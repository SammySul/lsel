// The balance simulator's crew: which project to save up for, and the jobs that make what it and the botnets lack.

import { ACTION_IDS, ACTIONS, type ActionId, isOnce } from "../content/actions.ts";
import { CELL_ADDON_IDS, CELL_ADDONS } from "../content/cells.ts";
import type { ItemId } from "../content/items.ts";
import { RIG_IDS, type RigId } from "../content/ops.ts";
import { apply, type Command } from "./commands.ts";
import { giftJobs } from "./diplomacy.ts";
import type { GameEvent } from "./events.ts";
import { buildable, gearJobs, rigWanted } from "./fleet.ts";
import {
  access,
  actionLock,
  actionShown,
  canAssign,
  claimable,
  crewSlots,
  departmentLevel,
  fullOutputs,
  inputsOf,
  missing,
  traceTarget,
} from "./rules.ts";
import type { GameState } from "./state.ts";

/** What makes an item: repeated jobs whose output or loot has it, and sales for coin. */
function producers(item: ItemId): ActionId[] {
  return ACTION_IDS.filter((id) => {
    const { result } = ACTIONS[id];
    if (isOnce(ACTIONS[id])) return false;
    if (item === "coin") return result.kind === "sale";
    if (result.kind === "items") return result.outputs.some((s) => s.item === item);
    if (result.kind === "loot") return result.table.some((s) => s.item === item);
    return false;
  });
}

const madeBy = new Map<ItemId, ActionId[]>();
const producersOf = (item: ItemId) => {
  const known = madeBy.get(item);
  if (known !== undefined) return known;
  const found = producers(item);
  madeBy.set(item, found);
  return found;
};

const xpRate = (id: ActionId) => ACTIONS[id].xp / ACTIONS[id].durationMs;

/** How a level lock is worked off: the best-paying repeated job in its department whose inputs are there, or a job toward the best one's. */
function train(state: GameState, id: ActionId, depth: number): ActionId | undefined {
  const { department, level } = ACTIONS[id];
  if (departmentLevel(state, department) >= level) return undefined;
  const jobs = ACTION_IDS.filter(
    (other) =>
      ACTIONS[other].department === department &&
      !isOnce(ACTIONS[other]) &&
      ACTIONS[other].result.kind !== "sale" &&
      buildable(state, other) &&
      fullOutputs(state, ACTIONS[other]).length === 0,
  ).sort((a, b) => xpRate(b) - xpRate(a));
  // a bar under way stays: switching would throw its progress away
  const going = Object.values(state.jobs).find(
    (job) => job?.phase === "working" && jobs.includes(job.action),
  );
  if (going !== undefined) return going.action;
  const ready = jobs.find((job) => missing(state, inputsOf(state, ACTIONS[job])).length === 0);
  if (ready !== undefined || depth > 2) return ready;
  for (const job of jobs) {
    const [short] = missing(state, inputsOf(state, ACTIONS[job]));
    const deeper = short === undefined ? undefined : chase(state, short.item, depth + 1);
    if (deeper !== undefined) return deeper;
  }
  return undefined;
}

/** A job that makes `item`, or one that makes what that job lacks, a few steps deep; failing that, one that levels toward it. */
function chase(state: GameState, item: ItemId, depth = 0): ActionId | undefined {
  if (depth > 3) return undefined;
  const all = producersOf(item);
  const late = access(state, 2);
  // a job whose outputs have no space waits; the first tier was tuned without this
  const runs = (id: ActionId) => !late || fullOutputs(state, ACTIONS[id]).length === 0;
  for (const id of all.filter((p) => buildable(state, p) && runs(p))) {
    const short = missing(state, inputsOf(state, ACTIONS[id]));
    if (short.length === 0) return id;
    const deeper = short[0] === undefined ? undefined : chase(state, short[0].item, depth + 1);
    if (deeper !== undefined) return deeper;
  }
  if (!late) return undefined;
  for (const id of all) {
    if (!actionShown(state, id) || actionLock(state, id)?.kind !== "level") continue;
    const job = train(state, id, depth);
    if (job !== undefined) return job;
  }
  return undefined;
}

const isRig = (id: ActionId): id is ActionId & RigId => RIG_IDS.some((rig) => rig === id);

/** Whether a repeated job is worth making as a goal: an implant with a node to take, a board for the first botnet, a rig a botnet has a slot for. */
function wanted(state: GameState, id: ActionId): boolean {
  if (id === "implant") {
    return (
      (state.items.implant ?? 0) === 0 && state.revealed.some((node) => claimable(state, node))
    );
  }
  if (id === "board") {
    const bots = state.botnets[0]?.bots.length ?? 3;
    if ((state.items.board ?? 0) === 0 && bots < 2) return true;
  }
  return isRig(id) && rigWanted(state, id);
}

const cost = (id: ActionId) => ACTIONS[id].inputs.reduce((sum, s) => sum + s.amount, 0);

/** The next project to save up for: the cheapest made-once action that can be started, and whose inputs the crew can make. */
function target(state: GameState): ActionId | undefined {
  return ACTION_IDS.filter((id) => {
    const action = ACTIONS[id];
    if (!(isOnce(action) || wanted(state, id)) || !buildable(state, id)) return false;
    return missing(state, inputsOf(state, action)).every(
      ({ item }) => chase(state, item) !== undefined,
    );
  }).sort((a, b) => cost(a) - cost(b))[0];
}

/** With no project to start, the cheapest one a department level still locks: the crew level toward it. */
function levelGoal(state: GameState): ActionId | undefined {
  if (!access(state, 2)) return undefined;
  const locked = ACTION_IDS.filter(
    (id) =>
      (isOnce(ACTIONS[id]) || isRig(id)) &&
      actionShown(state, id) &&
      actionLock(state, id)?.kind === "level",
  ).sort((a, b) => ACTIONS[a].level - ACTIONS[b].level || cost(a) - cost(b));
  for (const id of locked) {
    const job = train(state, id, 0);
    if (job !== undefined) return job;
  }
  return undefined;
}

/** The jobs the crew should be on now, most wanted first. */
export function plan(state: GameState): ActionId[] {
  const jobs: ActionId[] = [];
  const add = (job: ActionId | undefined) => {
    if (job !== undefined) jobs.push(job);
  };
  const goal = target(state);
  if (goal !== undefined) {
    const short = missing(state, inputsOf(state, ACTIONS[goal]));
    if (short.length === 0) jobs.push(goal);
    for (const { item } of short) add(chase(state, item));
  } else add(levelGoal(state));
  // scanning levels Recon to the level that traces
  if (traceTarget(state) !== undefined && actionShown(state, "trace")) {
    jobs.push(buildable(state, "trace") ? "trace" : "scan-block");
  }
  const bots = state.botnets[0]?.bots ?? [];
  if (state.botnets.length > 0 && bots.length === 0) add(chase(state, "board"));
  if (bots.some((bot) => bot.payloads.length === 0)) {
    add(chase(state, "ping-flood") ?? chase(state, "spam-run"));
  }
  const burners = 4 + 6 * Math.max(state.botnets.length - 1, 0);
  if ((state.items.burner ?? 0) < burners && state.botnets.length > 0) add(chase(state, "burner"));
  for (const item of gearJobs(state)) add(chase(state, item));
  for (const item of giftJobs(state)) add(chase(state, item));
  return jobs.filter((id, i) => jobs.indexOf(id) === i);
}

/** The best-paying job that needs nothing, for idle crew once the game is under way. */
function gather(state: GameState): ActionId | undefined {
  return ACTION_IDS.filter(
    (id) =>
      !isOnce(ACTIONS[id]) &&
      ACTIONS[id].inputs.length === 0 &&
      ACTIONS[id].result.kind !== "sale" &&
      buildable(state, id) &&
      fullOutputs(state, ACTIONS[id]).length === 0,
  ).sort((a, b) => xpRate(b) - xpRate(a))[0];
}

/** Puts the crew on the plan, and the rest on gathering; claims and sets up nodes. */
export function work(state: GameState, act: (command: Command) => void): void {
  const jobs = plan(state);
  const wanted = new Set(jobs);
  for (const crew of state.crew) {
    const job = state.jobs[crew];
    if (job !== undefined && (wanted.has(job.action) || isOnce(ACTIONS[job.action]))) {
      wanted.delete(job.action);
    }
  }
  for (const crew of state.crew) {
    const job = state.jobs[crew];
    if (job !== undefined && (jobs.includes(job.action) || isOnce(ACTIONS[job.action]))) continue;
    // a job with no space for what it makes only waits
    if (
      job !== undefined &&
      access(state, 2) &&
      fullOutputs(state, ACTIONS[job.action]).length > 0
    ) {
      act({ kind: "unassign", crew });
    }
    const next = [...wanted].find((id) => canAssign(state, crew, id));
    // a job no longer wanted that eats inputs would take what the plan needs
    if (next === undefined && job !== undefined && ACTIONS[job.action].inputs.length > 0) {
      act({ kind: "unassign", crew });
    }
    if (next === undefined) continue;
    act({ kind: "assign", crew, action: next });
    wanted.delete(next);
  }
  // anyone left idle gathers, taking nothing the plan's jobs need
  const idle = gather(state);
  for (const crew of state.crew.slice(0, crewSlots(state))) {
    if (state.jobs[crew] !== undefined) continue;
    const any = ACTION_IDS.find(
      (id) =>
        !isOnce(ACTIONS[id]) &&
        ACTIONS[id].inputs.length === 0 &&
        ACTIONS[id].result.kind !== "sale" &&
        canAssign(state, crew, id),
    );
    // early on the first such job is gathered, as tuned; later the best-paying one
    const pick = state.botnets.length > 1 && idle !== undefined ? idle : any;
    if (pick !== undefined) act({ kind: "assign", crew, action: pick });
  }
  for (const node of state.revealed) {
    if (claimable(state, node)) act({ kind: "claim", node });
  }
  for (const cell of state.cells) {
    if (cell.spec === null) act({ kind: "specialize", node: cell.node, spec: "scrappers" });
    for (const addon of CELL_ADDON_IDS) {
      if ((state.items[CELL_ADDONS[addon].kit] ?? 0) > 0)
        act({ kind: "install", node: cell.node, addon });
    }
  }
}

/** Runs a command against the game, keeping what it made happen. */
export const actor = (state: GameState, events: GameEvent[]) => (command: Command) => {
  events.push(...apply(state, command));
};
