// What an action is: inputs, outputs, time and XP, and how its result is given.

import type { DepartmentId } from "./departments.ts";
import type { FactionId } from "./factions.ts";
import type { ItemId, Stack } from "./items.ts";
import type { RoomId } from "./rooms.ts";
import type { UnlockId } from "./unlocks.ts";

export type Action = {
  readonly name: string;
  readonly department: DepartmentId;
  /** The department level that unlocks it. */
  readonly level: number;
  /** Unlocks that must be owned before it is listed. */
  readonly requires?: readonly UnlockId[];
  /** A room that must be built before it is listed, to `roomLevel` (1 if not given). */
  readonly room?: RoomId;
  readonly roomLevel?: number;
  /** The resource tier it works in: above 1 it needs access to that tier's nodes. */
  readonly tier?: number;
  /** The faction whose market it is run to: listed once one of that faction's nodes is on the map. */
  readonly market?: FactionId;
  readonly durationMs: number;
  /** Taken when a bar starts. */
  readonly inputs: readonly Stack[];
  readonly xp: number;
  /** Items and loot repeat for as long as someone is assigned; a room or an unlock is made once. */
  readonly result:
    | { readonly kind: "items"; readonly outputs: readonly Stack[] }
    | { readonly kind: "loot"; readonly table: readonly (Stack & { readonly weight: number })[] }
    /** Coin for the inputs; less as the same good is sold again and again. */
    | { readonly kind: "sale"; readonly coin: number }
    /** Puts the nearest untraced node on the map. */
    | { readonly kind: "reveal" }
    | { readonly kind: "room"; readonly room: RoomId; readonly level: number }
    | { readonly kind: "unlock"; readonly unlock: UnlockId };
};

export const MINUTE = 60_000;
export const one = (item: ItemId): Action["result"] => ({
  kind: "items",
  outputs: [{ item, amount: 1 }],
});
export const of = (...stacks: [number, ItemId][]): Stack[] =>
  stacks.map(([amount, item]) => ({ item, amount }));

/** Whether an action is made once (a room level, an unlock) instead of repeated. */
export const isOnce = (action: Action) =>
  action.result.kind === "room" || action.result.kind === "unlock";
