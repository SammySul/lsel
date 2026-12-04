// The balance simulator: plays a game headless with a simple greedy policy, and notes when each milestone of the pacing target is reached.

import { ACTION_IDS, ACTIONS, type ActionId, isOnce } from "../content/actions.ts";
import { DEPARTMENT_IDS } from "../content/departments.ts";
import type { ItemId } from "../content/items.ts";
import { DEFENSE_IDS, PAYLOAD_IDS } from "../content/ops.ts";
import { launchBlock, opsAt, route } from "./botnets.ts";
import { apply, type Command } from "./commands.ts";
import type { GameEvent } from "./events.ts";
import {
  access,
  actionLock,
  actionShown,
  canAssign,
  cellAt,
  claimable,
  crewSlots,
  departmentOpen,
  inputsOf,
  missing,
  traceTarget,
} from "./rules.ts";
import { type GameState, newGame } from "./state.ts";
import { TICK_MS, tick } from "./tick.ts";

/** What the pacing target (section 10) asks about, in the order a game reaches it. */
export type Milestone =
  | "first room"
  | "second department"
  | "second crew slot"
  | "first board"
  | "first sweep"
  | "first node claimed"
  | "tier 2 open"
  | "first faction Trusted"
  | "first vault";

const DECIDE_EVERY = 50;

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

const open = (state: GameState, id: ActionId) =>
  actionShown(state, id) && actionLock(state, id) === null;

/** A job that makes `item`, or one that makes what that job lacks, a few steps deep. */
function chase(state: GameState, item: ItemId, depth = 0): ActionId | undefined {
  if (depth > 3) return undefined;
  for (const id of producers(item).filter((p) => open(state, p))) {
    const short = missing(state, inputsOf(state, ACTIONS[id]));
    if (short.length === 0) return id;
    const deeper = short[0] === undefined ? undefined : chase(state, short[0].item, depth + 1);
    if (deeper !== undefined) return deeper;
  }
  return undefined;
}

/** Whether an implant or a board is worth making: one has a use and there is none in the lockers. */
function wanted(state: GameState, id: ActionId): boolean {
  if (id === "implant") {
    return (
      (state.items.implant ?? 0) === 0 && state.revealed.some((node) => claimable(state, node))
    );
  }
  if (id === "board") {
    const bots = state.botnets[0]?.bots.length ?? 3;
    return (state.items.board ?? 0) === 0 && bots < 2;
  }
  return false;
}

/** The next project to save up for: the cheapest made-once action that can be started, and whose inputs the crew can make. */
function target(state: GameState): ActionId | undefined {
  const cost = (id: ActionId) => ACTIONS[id].inputs.reduce((sum, s) => sum + s.amount, 0);
  return ACTION_IDS.filter((id) => {
    const action = ACTIONS[id];
    if (!(isOnce(action) || wanted(state, id)) || !open(state, id)) return false;
    return missing(state, inputsOf(state, action)).every(
      ({ item }) => chase(state, item) !== undefined,
    );
  }).sort((a, b) => cost(a) - cost(b))[0];
}

/** The jobs the crew should be on now, most wanted first. */
export function plan(state: GameState): ActionId[] {
  const jobs: ActionId[] = [];
  const goal = target(state);
  if (goal !== undefined) {
    const short = missing(state, inputsOf(state, ACTIONS[goal]));
    if (short.length === 0) jobs.push(goal);
    for (const { item } of short) {
      const job = chase(state, item);
      if (job !== undefined && !jobs.includes(job)) jobs.push(job);
    }
  }
  // scanning levels Recon to the level that traces
  if (traceTarget(state) !== undefined && actionShown(state, "trace")) {
    jobs.push(open(state, "trace") ? "trace" : "scan-block");
  }
  const bots = state.botnets[0]?.bots ?? [];
  if (state.botnets.length > 0 && bots.length === 0) {
    const job = chase(state, "board");
    if (job !== undefined) jobs.push(job);
  }
  if (bots.some((bot) => bot.payloads.length === 0)) {
    const job = chase(state, "ping-flood") ?? chase(state, "spam-run");
    if (job !== undefined) jobs.push(job);
  }
  if ((state.items.burner ?? 0) < 4 && state.botnets.length > 0) {
    const job = chase(state, "burner");
    if (job !== undefined) jobs.push(job);
  }
  return jobs.filter((id, i) => jobs.indexOf(id) === i);
}

/** One decision: put the crew on the plan, claim and set up nodes, and keep the botnet busy. */
function decide(state: GameState): GameEvent[] {
  const events: GameEvent[] = [];
  const act = (command: Command) => events.push(...apply(state, command));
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
  for (const crew of state.crew.slice(0, crewSlots(state))) {
    if (state.jobs[crew] !== undefined) continue;
    const any = ACTION_IDS.find(
      (id) =>
        !isOnce(ACTIONS[id]) &&
        ACTIONS[id].inputs.length === 0 &&
        ACTIONS[id].result.kind !== "sale" &&
        canAssign(state, crew, id),
    );
    if (any !== undefined) act({ kind: "assign", crew, action: any });
  }
  for (const node of state.revealed) {
    if (claimable(state, node)) act({ kind: "claim", node });
    if (cellAt(state, node)?.spec === null) act({ kind: "specialize", node, spec: "scrappers" });
  }
  manageBotnet(state, act);
  return events;
}

function manageBotnet(state: GameState, act: (command: Command) => void): void {
  const botnet = state.botnets[0];
  if (botnet === undefined || botnet.op !== null) return;
  if ((state.items.board ?? 0) > 0) act({ kind: "add-bot", botnet: 0, rig: "board" });
  botnet.bots.forEach((bot, index) => {
    const payload = PAYLOAD_IDS.find((id) => (state.items[id] ?? 0) > 0);
    if (bot.payloads.length === 0 && payload !== undefined) {
      act({ kind: "fit", botnet: 0, bot: index, item: payload });
    }
    const defense = DEFENSE_IDS.find((id) => (state.items[id] ?? 0) > 0);
    if (bot.defenses.length === 0 && defense !== undefined) {
      act({ kind: "fit", botnet: 0, bot: index, item: defense });
    }
  });
  const near = state.revealed
    .filter((node) => opsAt(state, node).includes("sweep"))
    .sort((a, b) => (route(state, a)?.length ?? 99) - (route(state, b)?.length ?? 99))[0];
  if (near !== undefined && launchBlock(state, 0, "sweep", near) === null) {
    act({ kind: "launch", botnet: 0, op: "sweep", node: near });
  }
}

/** When the game reached a milestone, if it did. */
function reached(state: GameState, events: readonly GameEvent[]): Milestone[] {
  const hits: Milestone[] = [];
  if (events.some((e) => e.kind === "room-built")) hits.push("first room");
  if (events.some((e) => e.kind === "crew-joined")) hits.push("second crew slot");
  if (events.some((e) => e.kind === "botnet-launched")) hits.push("first sweep");
  if (events.some((e) => e.kind === "node-claimed")) hits.push("first node claimed");
  if (events.some((e) => e.kind === "vault-cleared")) hits.push("first vault");
  if (events.some((e) => e.kind === "rank-changed" && e.rank === "trusted")) {
    hits.push("first faction Trusted");
  }
  if (state.found.includes("board")) hits.push("first board");
  if (access(state, 2)) hits.push("tier 2 open");
  return hits;
}

export type Report = { ms: Partial<Record<Milestone, number>>; state: GameState };

/** Plays a new game on `seed` for `ms` of game time, deciding every 10 seconds. */
export function simulate(seed: number, ms: number): Report {
  const state = newGame(seed);
  const at: Partial<Record<Milestone, number>> = {};
  for (let t = 0; t < ms / TICK_MS; t++) {
    const decided = t % DECIDE_EVERY === 0 ? decide(state) : [];
    const events = [...decided, ...tick(state, true)];
    const now = (t + 1) * TICK_MS;
    for (const hit of reached(state, events)) at[hit] ??= now;
    // three are open from the start
    if (DEPARTMENT_IDS.filter((d) => departmentOpen(state, d)).length >= 4) {
      at["second department"] ??= now;
    }
  }
  return { ms: at, state };
}
