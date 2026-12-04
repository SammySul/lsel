// The balance simulator's botnets: rigs and gear to make, bots to add and fit, and which op is worth a try.

import { ACTIONS, type ActionId } from "../content/actions.ts";
import type { FactionId } from "../content/factions.ts";
import type { ItemId } from "../content/items.ts";
import {
  DAMAGE_PER_LEVEL,
  DEFENSE_IDS,
  DEFENSES,
  type DefenseId,
  type DefenseType,
  edge,
  HOSTILES,
  type Hostile,
  PAYLOAD_IDS,
  PAYLOADS,
  type PayloadId,
  RIG_IDS,
  RIGS,
  type RigId,
  SKILL_IDS,
} from "../content/ops.ts";
import {
  botSlots,
  botStats,
  hostilesAt,
  launchBlock,
  opsAt,
  rebuilt,
  route,
  skillLevel,
  vaultAt,
} from "./botnets.ts";
import { apply, type Command } from "./commands.ts";
import { ENEMIES } from "./diplomacy.ts";
import type { GameEvent } from "./events.ts";
import { advanceBotnets } from "./fight.ts";
import { mapOf, type NodeId, nodeOf } from "./map.ts";
import { access, actionLock, actionShown, damageBonus, ownerOf, traceTarget } from "./rules.ts";
import type { GameState, OpKind } from "./state.ts";

/** What the policy remembers between decisions: fights already estimated, when each sweep is next asked home, and each day's contracts. */
export type Mind = {
  estimates: Map<string, number>;
  since: number[];
  done: { day: number; by: Partial<Record<FactionId, number>> };
};

export const newMind = (): Mind => ({ estimates: new Map(), since: [], done: { day: 0, by: {} } });

export const buildable = (state: GameState, id: ActionId) =>
  actionShown(state, id) && actionLock(state, id) === null;

const owned = (state: GameState, item: PayloadId | DefenseId | RigId) => {
  let count = state.items[item] ?? 0;
  for (const { bots } of state.botnets) {
    for (const bot of bots) {
      count += bot.payloads.filter((p) => p.id === item).length;
      count += bot.defenses.filter((d) => d === item).length;
    }
  }
  return count;
};

/** The least rig tier each botnet takes: the second comes with towers, the third with clusters. */
const ERA = [1, 3, 5];

/** Whether a botnet takes a rig: a slot is free, the rig is of its two classes, and it has fewer than three of it. A bot can't be taken out again. */
function takes(state: GameState, b: number, rig: RigId): boolean {
  const bots = state.botnets[b]?.bots ?? [];
  const from = ERA[b] ?? 1;
  const { tier } = RIGS[rig];
  return (
    bots.length < botSlots(state) &&
    tier >= from &&
    tier <= from + 1 &&
    bots.filter((bot) => bot.rig === rig).length < 3
  );
}

/** Whether to make `id`, the best rig the crew can make: a botnet takes it, and none is waiting in the lockers. */
export const rigWanted = (state: GameState, id: RigId) =>
  (state.items[id] ?? 0) === 0 && state.botnets.some((_, b) => takes(state, b, id));

const crafted = <T extends string>(ids: readonly T[]) =>
  ids.filter((id): id is T & ActionId => id in ACTIONS);

/** The gear to make: patches, then a piece of each payload and defense type for every slot, up to one botnet's worth. */
export function gearJobs(state: GameState): ItemId[] {
  if (!access(state, 2)) return [];
  const bots = state.botnets.flatMap((net) => net.bots);
  const jobs: ItemId[] = [];
  if ((state.items.patch ?? 0) < Math.max(10, 5 * bots.length)) jobs.push("patch");
  const slots = (of: "payloads" | "defenses") =>
    Math.min(
      bots.reduce((sum, bot) => sum + RIGS[bot.rig][of], 0),
      18,
    );
  for (const type of ["flood", "exploit", "lure"] as const) {
    const ids = PAYLOAD_IDS.filter((id) => PAYLOADS[id].type === type);
    const have = ids.reduce((sum, id) => sum + owned(state, id), 0);
    const make = crafted(ids).filter((id) => buildable(state, id));
    const best = make.sort((a, b) => PAYLOADS[b].everyMs - PAYLOADS[a].everyMs)[0];
    if (have < slots("payloads") && best !== undefined) jobs.push(best);
  }
  for (const type of ["firewall", "hardening", "stealth"] as const) {
    const ids = DEFENSE_IDS.filter((id) => DEFENSES[id].type === type);
    const have = ids.reduce((sum, id) => sum + owned(state, id), 0);
    const best = crafted(ids).find((id) => buildable(state, id));
    if (have < slots("defenses") && best !== undefined) jobs.push(best);
  }
  return jobs;
}

/** How much of a group a payload takes off each millisecond, on average. */
function payloadValue(state: GameState, id: PayloadId, foes: readonly Hostile[]): number {
  const attack = PAYLOADS[id];
  const scale =
    1 + DAMAGE_PER_LEVEL * (skillLevel(state, attack.type) - 1) + damageBonus(state, attack.type);
  let value = 0;
  for (const foe of foes) {
    const hit = attack.accuracy * (1 - foe.stealth);
    const mean = ((attack.min + attack.max) / 2) * edge(attack.type, foe.lean) * scale;
    value += (hit * Math.max(mean - foe.hardening, 1)) / (foe.uptime + foe.firewall);
  }
  return value / attack.everyMs;
}

const defenseValue = (id: DefenseId) => {
  const { firewall, hardening, stealth } = DEFENSES[id];
  return firewall / 40 + hardening / 3 + stealth * 8;
};

/** How hard a group's attacks hit a bot leaning on `lean`, as a share of their plain damage. */
function leanEdge(foes: readonly Hostile[], lean: DefenseType): number {
  let total = 0;
  let edged = 0;
  for (const { attack } of foes) {
    const dps = ((attack.min + attack.max) / 2) * attack.accuracy * (1000 / attack.everyMs);
    total += dps;
    edged += dps * edge(attack.type, lean);
  }
  return total === 0 ? 1 : edged / total;
}

const stock = <T extends string>(state: GameState, ids: readonly T[]) =>
  ids.flatMap((id) => Array<T>(state.items[id as never] ?? 0).fill(id));

/** Takes every piece off a botnet at home, puts its strongest bot first, and fits the best gear for the op from the lockers. */
export function refit(
  state: GameState,
  b: number,
  kind: OpKind,
  node: NodeId,
  act: (command: Command) => void,
): void {
  const botnet = state.botnets[b];
  if (botnet === undefined || botnet.op !== null) return;
  const foes = hostilesAt(state, kind, node).map((id) => HOSTILES[id]);
  // the first bot online takes every hit
  for (let i = 0; i < botnet.bots.length; i++) {
    for (let at = botnet.bots.length - 1; at > i; at--) {
      const [a, z] = [botnet.bots[at - 1], botnet.bots[at]];
      if (a && z && RIGS[z.rig].uptime > RIGS[a.rig].uptime) {
        act({ kind: "move-bot", botnet: b, bot: at, by: -1 });
      }
    }
  }
  botnet.bots.forEach((bot, at) => {
    for (const { id } of [...bot.payloads]) act({ kind: "unfit", botnet: b, bot: at, item: id });
    for (const id of [...bot.defenses]) act({ kind: "unfit", botnet: b, bot: at, item: id });
  });
  const value = new Map(PAYLOAD_IDS.map((id) => [id, payloadValue(state, id, foes)]));
  const payloads = stock(state, PAYLOAD_IDS).sort(
    (x, y) => (value.get(y) ?? 0) - (value.get(x) ?? 0),
  );
  const first = (id: DefenseId) => defenseValue(id) + 6 * (1 - leanEdge(foes, DEFENSES[id].type));
  botnet.bots.forEach((bot, at) => {
    for (let slot = 0; slot < RIGS[bot.rig].payloads; slot++) {
      const item = payloads.shift();
      if (item !== undefined) act({ kind: "fit", botnet: b, bot: at, item });
    }
    const defenses = stock(state, DEFENSE_IDS);
    const lead = defenses.sort((x, y) => first(y) - first(x))[0];
    if (lead === undefined) return;
    act({ kind: "fit", botnet: b, bot: at, item: lead });
    for (let slot = 1; slot < RIGS[bot.rig].defenses; slot++) {
      const item = stock(state, DEFENSE_IDS).sort((x, y) => defenseValue(y) - defenseValue(x))[0];
      if (item !== undefined) act({ kind: "fit", botnet: b, bot: at, item });
    }
  });
}

const RUNS = 6;

/** Wins in a few tries of an op from a copy of the game, the botnet whole and fitted for it. */
function estimate(state: GameState, mind: Mind, b: number, kind: OpKind, node: NodeId): number {
  const botnet = state.botnets[b];
  if (botnet === undefined) return 0;
  const gear = [...PAYLOAD_IDS, ...DEFENSE_IDS].map((id) => Math.min(owned(state, id), 18));
  const key = JSON.stringify([
    b,
    kind,
    node,
    botnet.bots.map((bot) => bot.rig),
    SKILL_IDS.map((skill) => skillLevel(state, skill)),
    gear,
    Math.min(state.items.patch ?? 0, 30),
    state.raid?.tier ?? 0,
  ]);
  const known = mind.estimates.get(key);
  if (known !== undefined) return known;
  let wins = 0;
  for (let run = 0; run < RUNS; run++) {
    const copy = structuredClone(state);
    copy.rng = (state.rng ^ Math.imul(run + 1, 0x9e3779b1)) | 0;
    copy.botnets = copy.botnets.map((net, i) => (i === b ? net : { bots: [], op: null }));
    const net = copy.botnets[b];
    if (net === undefined) return 0;
    net.op = null;
    for (const bot of net.bots) {
      bot.uptime = botStats(bot).uptime;
      bot.patchMs = 0;
    }
    copy.items.burner = 99;
    refit(copy, b, kind, node, (command) => apply(copy, command));
    if (apply(copy, { kind: "launch", botnet: b, op: kind, node }).length === 0) break;
    const events: GameEvent[] = [];
    for (let i = 0; i < 9000 && net.op !== null; i++) advanceBotnets(copy, events);
    if (net.op === null && !events.some((e) => e.kind === "op-lost")) wins++;
  }
  mind.estimates.set(key, wins);
  return wins;
}

const tierOf = (state: GameState, node: NodeId) => nodeOf(mapOf(state.seed), node).tier;

/** The strongest rig tier a botnet runs. */
const reach = (state: GameState, b: number) =>
  Math.max(0, ...(state.botnets[b]?.bots ?? []).map((bot) => RIGS[bot.rig].tier));

const hidden = (state: GameState, node: NodeId) =>
  nodeOf(mapOf(state.seed), node).links.some((link) => !state.revealed.includes(link));

/** Vaults not cleared yet and nodes to take, easiest tier first; a rival's node only when nothing else is left to trace, and only to open the map. */
function fixedOps(state: GameState): { kind: OpKind; node: NodeId }[] {
  const stuck = traceTarget(state) === undefined;
  const ops: { kind: OpKind; node: NodeId; rank: number }[] = [];
  for (const node of state.revealed) {
    const kinds = opsAt(state, node);
    const hops = route(state, node)?.length;
    if (hops === undefined) continue;
    const rank = tierOf(state, node) * 1000 + hops;
    const owner = ownerOf(state, node);
    const enemy = ENEMIES.some((faction) => faction === owner);
    if (kinds.includes("garrison") && (owner === "gangs" || owner === "bots")) {
      ops.push({ kind: "garrison", node, rank });
    } else if (kinds.includes("garrison") && enemy && stuck && hidden(state, node)) {
      ops.push({ kind: "garrison", node, rank: rank + 500 });
    }
    const vault = vaultAt(state.seed, node);
    if (vault !== undefined && !state.vaults.includes(vault)) {
      ops.push({ kind: "vault", node, rank: rank + 100 });
    }
  }
  return ops.sort((a, b) => a.rank - b.rank);
}

type Target = { kind: OpKind; node: NodeId };

/** A raid to repel or a fight to win that the estimate says this botnet wins; none before tier 2, which was tuned on sweeps alone. */
function fight(state: GameState, mind: Mind, b: number): Target | null {
  if (!access(state, 2)) return null;
  const busy = state.botnets.flatMap((net, i) => (net.op === null || i === b ? [] : [net.op.node]));
  const raid = state.raid;
  if (raid !== null && !busy.includes(raid.node)) {
    if (estimate(state, mind, b, "raid", raid.node) >= RUNS / 2)
      return { kind: "raid", node: raid.node };
  }
  for (const op of fixedOps(state)
    .filter((o) => !busy.includes(o.node))
    .slice(0, 4)) {
    if (tierOf(state, op.node) > reach(state, b) + 1) break;
    if (estimate(state, mind, b, op.kind, op.node) >= RUNS / 2) return op;
  }
  return null;
}

/** The op a botnet at home should go on: a fight it wins, or else a sweep it can stand. */
function choose(state: GameState, mind: Mind, b: number): Target | null {
  const fixed = fight(state, mind, b);
  if (fixed !== null) return fixed;
  const sweeps = state.revealed.filter(
    (node) => opsAt(state, node).includes("sweep") && route(state, node) !== null,
  );
  const bounty = state.bounty?.node;
  if (bounty !== undefined && sweeps.includes(bounty) && tierOf(state, bounty) <= reach(state, b)) {
    return { kind: "sweep", node: bounty };
  }
  const near = sweeps
    .filter((node) => tierOf(state, node) <= Math.max(reach(state, b), 1))
    .sort(
      (x, y) =>
        tierOf(state, y) - tierOf(state, x) ||
        (route(state, x)?.length ?? 99) - (route(state, y)?.length ?? 99),
    )[0];
  return near === undefined ? null : { kind: "sweep", node: near };
}

/** The best rig in the lockers a botnet takes. */
const addable = (state: GameState, b: number): RigId | undefined =>
  [...RIG_IDS].reverse().find((id) => (state.items[id] ?? 0) > 0 && takes(state, b, id));

/** A sweep has no end: every 10 minutes it is asked whether a fight is worth coming home for. */
const CHECK_TICKS = (10 * 60_000) / 200;

/** Whether a botnet out sweeping should come home: for a new bot, or for a fight it now wins. */
function recall(state: GameState, mind: Mind, b: number): boolean {
  const botnet = state.botnets[b];
  if (botnet?.op?.kind !== "sweep" || botnet.op.phase !== "fight") return false;
  if (addable(state, b) !== undefined) return true;
  if (state.ticks < (mind.since[b] ?? 0)) return false;
  mind.since[b] = state.ticks + CHECK_TICKS;
  return fight(state, mind, b) !== null;
}

/** Adds what rigs are waiting, fits each botnet at home for its next op and sends it, and calls sweeps home for better. */
export function manageBotnets(state: GameState, mind: Mind, act: (command: Command) => void): void {
  state.botnets.forEach((botnet, b) => {
    if (botnet.op !== null) {
      if (recall(state, mind, b)) act({ kind: "recall", botnet: b });
      return;
    }
    for (let rig = addable(state, b); rig !== undefined; rig = addable(state, b)) {
      act({ kind: "add-bot", botnet: b, rig });
    }
    if (botnet.bots.length === 0 || !rebuilt(botnet)) return;
    const next = choose(state, mind, b);
    if (next === null) return;
    refit(state, b, next.kind, next.node, act);
    if (launchBlock(state, b, next.kind, next.node) !== null) return;
    act({ kind: "launch", botnet: b, op: next.kind, node: next.node });
    mind.since[b] = state.ticks + CHECK_TICKS;
  });
}
