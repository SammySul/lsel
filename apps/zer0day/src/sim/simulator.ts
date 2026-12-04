// The balance simulator: plays a game headless with a simple greedy policy, and notes when each milestone of the pacing target is reached.

import { DEPARTMENT_IDS } from "../content/departments.ts";
import { deal } from "./diplomacy.ts";
import type { GameEvent } from "./events.ts";
import { type Mind, manageBotnets, newMind } from "./fleet.ts";
import { actor, work } from "./policy.ts";
import { access, departmentOpen } from "./rules.ts";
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
  | "first vault"
  | "second botnet"
  | "tier 3 open"
  | "tier 4 open"
  | "tier 5 open"
  | "tier 6 open"
  | "first faction absorbed"
  | "Root cleared";

/** Ten seconds between decisions at first; a minute once there is a second botnet, to stay fast. */
const DECIDE_EVERY = 50;
const DECIDE_LATE = 300;

/** One decision: the crew's jobs and nodes, the factions, and the botnets. */
function decide(state: GameState, mind: Mind): GameEvent[] {
  const events: GameEvent[] = [];
  const act = actor(state, events);
  work(state, act);
  deal(state, mind, act);
  manageBotnets(state, mind, act);
  return events;
}

const TIERS = [2, 3, 4, 5, 6] as const;

/** When the game reached a milestone, if it did. */
function reached(state: GameState, events: readonly GameEvent[], decided: boolean): Milestone[] {
  const hits: Milestone[] = [];
  for (const e of events) {
    if (e.kind === "room-built") hits.push("first room");
    if (e.kind === "crew-joined") hits.push("second crew slot");
    if (e.kind === "botnet-launched") hits.push("first sweep");
    if (e.kind === "node-claimed") hits.push("first node claimed");
    if (e.kind === "vault-cleared") hits.push("first vault");
    if (e.kind === "vault-cleared" && e.vault === "root") hits.push("Root cleared");
    if (e.kind === "rank-changed" && e.rank === "trusted") hits.push("first faction Trusted");
    if (e.kind === "protectorate") hits.push("first faction absorbed");
  }
  if (state.found.includes("board")) hits.push("first board");
  if (state.botnets.length >= 2) hits.push("second botnet");
  // access reads the whole map, so it is checked at each decision only
  if (decided) for (const tier of TIERS) if (access(state, tier)) hits.push(`tier ${tier} open`);
  return hits;
}

export type Report = { ms: Partial<Record<Milestone, number>>; state: GameState };

const DAY_TICKS = (24 * 60 * 60 * 1000) / TICK_MS;

/** Plays a new game on `seed` for `ms` of game time, deciding every 10 seconds, and every minute later on; `daily` sees the game at the end of each day. */
export function simulate(
  seed: number,
  ms: number,
  daily?: (state: GameState, day: number) => void,
): Report {
  const state = newGame(seed);
  const mind = newMind();
  const at: Partial<Record<Milestone, number>> = {};
  let next = 0;
  for (let t = 0; t < ms / TICK_MS; t++) {
    const deciding = t === next;
    if (deciding) next += state.botnets.length > 1 ? DECIDE_LATE : DECIDE_EVERY;
    const decided = deciding ? decide(state, mind) : [];
    const events = [...decided, ...tick(state, true)];
    const now = (t + 1) * TICK_MS;
    for (const hit of reached(state, events, deciding)) at[hit] ??= now;
    // three are open from the start
    if (deciding && DEPARTMENT_IDS.filter((d) => departmentOpen(state, d)).length >= 4) {
      at["second department"] ??= now;
    }
    if ((t + 1) % DAY_TICKS === 0) daily?.(state, (t + 1) / DAY_TICKS);
  }
  return { ms: at, state };
}
