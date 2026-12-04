// Raids on cells that border hostile nodes: when one starts, who sends it, the warning, and the tripwires that turn it away.

import { CELL_ADDONS } from "../content/cells.ts";
import { RAID_EVERY_MS, RAID_WARN_MS, RAIDS } from "../content/ops.ts";
import type { GameEvent } from "./events.ts";
import { mapOf, type NetNode, type NodeId, nodeOf } from "./map.ts";
import { random } from "./roll.ts";
import { atWar, cellAt, isFaction, ownerOf } from "./rules.ts";
import type { Cell, GameState, Snapshot } from "./state.ts";
import { TICK_MS } from "./time.ts";

const RAID_TIERS = Object.keys(RAIDS).map(Number);
const TOP_TIER = Math.max(...RAID_TIERS);

/** Whether a traced node's holder raids you: gangs and rogue bots always, a faction while at war. */
function raider(state: Snapshot, node: NodeId): boolean {
  if (!state.revealed.includes(node)) return false;
  const owner = ownerOf(state, node);
  if (owner === "gangs" || owner === "bots") return true;
  return owner !== "you" && owner !== "none" && atWar(state, owner);
}

/** Where a raid on a cell comes from: its strongest raiding neighbor, an at-war faction's before a gang's of the same tier. */
export function raidFrom(state: Snapshot, node: NodeId): NetNode | undefined {
  const map = mapOf(state.seed);
  let from: NetNode | undefined;
  for (const link of nodeOf(map, node).links) {
    if (!raider(state, link)) continue;
    const next = nodeOf(map, link);
    const stronger =
      from === undefined ||
      next.tier > from.tier ||
      (next.tier === from.tier && isFaction(next.holder) && !isFaction(from.holder));
    if (stronger) from = next;
  }
  return from;
}

/** Every cell a raid could hit, with the tier it would come from: its strongest raiding neighbor's. */
export function raidTargets(state: Snapshot): { node: NodeId; tier: number }[] {
  return state.cells.flatMap((cell) => {
    const from = raidFrom(state, cell.node);
    return from === undefined ? [] : [{ node: cell.node, tier: Math.min(from.tier, TOP_TIER) }];
  });
}

/** The cells a Listening post hears a raid coming for: every one a raid could hit, while the next roll is under 2 minutes off. */
export function raidWarning(state: Snapshot): NodeId[] {
  if (state.raid !== null || state.raidMs > RAID_WARN_MS) return [];
  if (!state.cells.some((cell) => cell.spec === "listening-post")) return [];
  return raidTargets(state).map((target) => target.node);
}

/** How much of a raid a cell's add-ons turn away, 0 to 1. */
const guardOf = (cell: { readonly addons: readonly Cell["addons"][number][] } | undefined) =>
  Math.min(
    (cell?.addons ?? []).reduce((sum, addon) => sum + CELL_ADDONS[addon].guard, 0),
    1,
  );

/** A raid on one of the cells that can be hit, if none is on now; each tripwire there turns half of them away. */
export function startRaid(state: GameState, events: GameEvent[]): void {
  if (state.raid !== null) return;
  const targets = raidTargets(state);
  const target = targets[Math.floor(random(state) * targets.length)];
  if (target === undefined) return;
  if (random(state) < guardOf(cellAt(state, target.node))) {
    events.push({ kind: "raid-repelled", node: target.node, alone: true });
    return;
  }
  state.raid = target;
  events.push({ kind: "raid-started", node: target.node });
}

/** Raids start only in open play, at most one every 20 to 40 minutes; a Listening post hears one 2 minutes out. */
export function advanceRaids(state: GameState, events: GameEvent[], live: boolean): void {
  if (state.raid !== null && cellAt(state, state.raid.node) === undefined) state.raid = null;
  if (!live) return;
  const before = state.raidMs;
  state.raidMs -= TICK_MS;
  if (before > RAID_WARN_MS && state.raidMs <= RAID_WARN_MS) {
    const nodes = raidWarning(state);
    if (nodes.length > 0) events.push({ kind: "raid-coming", nodes });
  }
  if (state.raidMs > 0) return;
  const [min, max] = RAID_EVERY_MS;
  state.raidMs = min + random(state) * (max - min);
  startRaid(state, events);
}
