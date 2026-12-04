// Raids on cells that border hostile nodes: when one starts, and the tripwires that turn it away.

import { CELL_ADDONS } from "../content/cells.ts";
import { RAID_EVERY_MS, RAIDS } from "../content/ops.ts";
import type { GameEvent } from "./events.ts";
import { mapOf, type NodeId, nodeOf } from "./map.ts";
import { random } from "./roll.ts";
import { atWar, cellAt, ownerOf } from "./rules.ts";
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

/** Every cell a raid could hit, with the tier it would come from: its strongest raiding neighbor's. */
export function raidTargets(state: Snapshot): { node: NodeId; tier: number }[] {
  const map = mapOf(state.seed);
  return state.cells.flatMap((cell) => {
    const tiers = nodeOf(map, cell.node)
      .links.filter((link) => raider(state, link))
      .map((link) => nodeOf(map, link).tier);
    if (tiers.length === 0) return [];
    return [{ node: cell.node, tier: Math.min(Math.max(...tiers), TOP_TIER) }];
  });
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

/** Raids start only in open play, at most one every 20 to 40 minutes. */
export function advanceRaids(state: GameState, events: GameEvent[], live: boolean): void {
  if (state.raid !== null && cellAt(state, state.raid.node) === undefined) state.raid = null;
  if (!live) return;
  state.raidMs -= TICK_MS;
  if (state.raidMs > 0) return;
  const [min, max] = RAID_EVERY_MS;
  state.raidMs = min + random(state) * (max - min);
  startRaid(state, events);
}
