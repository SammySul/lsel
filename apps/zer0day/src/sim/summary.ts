// What changed while the player was away.

import type { CrewId } from "../content/crew.ts";
import { DEPARTMENT_IDS, type DepartmentId } from "../content/departments.ts";
import { ITEM_IDS, type ItemId } from "../content/items.ts";
import { SKILL_IDS, type SkillId, type VaultId } from "../content/ops.ts";
import { ROOM_IDS, type RoomId } from "../content/rooms.ts";
import type { UnlockId } from "../content/unlocks.ts";
import { LEVELS } from "./levels.ts";
import type { NodeId } from "./map.ts";
import { ownedNodes, space } from "./rules.ts";
import type { Snapshot } from "./state.ts";

/** What changed while the player was away: the "While you were away" panel. */
export type Summary = {
  readonly awayMs: number;
  /** Net change of each item that changed, in the order items are listed. */
  readonly items: readonly { readonly item: ItemId; readonly change: number }[];
  readonly levels: readonly {
    readonly department: DepartmentId;
    readonly from: number;
    readonly to: number;
  }[];
  readonly rooms: readonly { readonly room: RoomId; readonly level: number }[];
  readonly unlocks: readonly UnlockId[];
  readonly crew: readonly CrewId[];
  readonly traced: readonly NodeId[];
  readonly claimed: readonly NodeId[];
  /** Ops levels gained. */
  readonly skills: readonly {
    readonly skill: SkillId;
    readonly from: number;
    readonly to: number;
  }[];
  readonly vaults: readonly VaultId[];
  /** Items with no space left at the end: what stopped being made. */
  readonly full: readonly ItemId[];
};

const added = <T>(before: readonly T[], after: readonly T[]) =>
  after.filter((x) => !before.includes(x));

export function summarize(before: Snapshot, after: Snapshot, awayMs: number): Summary {
  return {
    awayMs,
    items: ITEM_IDS.map((item) => ({
      item,
      change: Math.round((after.items[item] ?? 0) - (before.items[item] ?? 0)),
    })).filter(({ change }) => change !== 0),
    levels: DEPARTMENT_IDS.map((department) => ({
      department,
      from: LEVELS.levelOf(before.xp[department] ?? 0),
      to: LEVELS.levelOf(after.xp[department] ?? 0),
    })).filter(({ from, to }) => to > from),
    rooms: ROOM_IDS.filter((m) => (after.rooms[m] ?? 0) > (before.rooms[m] ?? 0)).map((room) => ({
      room,
      level: after.rooms[room] ?? 0,
    })),
    unlocks: added(before.unlocks, after.unlocks),
    crew: added(before.crew, after.crew),
    traced: added(before.revealed, after.revealed),
    claimed: added(ownedNodes(before), ownedNodes(after)),
    skills: SKILL_IDS.map((skill) => ({
      skill,
      from: LEVELS.levelOf(before.ops[skill] ?? 0),
      to: LEVELS.levelOf(after.ops[skill] ?? 0),
    })).filter(({ from, to }) => to > from),
    vaults: added(before.vaults, after.vaults),
    full: ITEM_IDS.filter((item) => space(after, item) === 0),
  };
}

/** Whether anything at all happened. */
export const eventful = (s: Summary) =>
  s.items.length +
    s.levels.length +
    s.rooms.length +
    s.unlocks.length +
    s.crew.length +
    s.traced.length +
    s.claimed.length +
    s.skills.length +
    s.vaults.length >
  0;
