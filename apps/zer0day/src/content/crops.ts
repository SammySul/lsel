// What a Grow room bed can grow, and how long each takes.

import { ITEMS, type ItemId, type Stack } from "./items.ts";
import { idsOf } from "./table.ts";

/** Grown in a Grow room bed on a timer, with nobody assigned. */
export type Crop = {
  readonly name: string;
  /** The Hydroponics level that lets it be planted. */
  readonly level: number;
  /** The resource tier it belongs to: above 1 it needs access to that tier's nodes. */
  readonly tier: number;
  readonly growMs: number;
  /** Taken when a bed is planted. */
  readonly cost: readonly Stack[];
  readonly item: ItemId;
  readonly amount: number;
  /** Hydroponics XP per harvest. */
  readonly xp: number;
};

/** A crop of a tier: four a harvest, planted at the tier's level for water. */
const crop = (item: ItemId, tier: number, minutes: number, water: number, xp: number): Crop => ({
  name: ITEMS[item].name,
  level: tier === 1 ? 1 : 15 * (tier - 1),
  tier,
  growMs: minutes * 60_000,
  cost: [{ item: "water", amount: water }],
  item,
  amount: 4,
  xp,
});

const table = {
  greens: crop("greens", 1, 5, 2, 20),
  beans: crop("beans", 2, 10, 3, 60),
  grain: crop("grain", 3, 15, 4, 180),
  peppers: crop("peppers", 4, 20, 5, 440),
  fruit: crop("fruit", 5, 25, 6, 750),
  mushrooms: crop("mushrooms", 6, 30, 8, 1260),
} as const satisfies Record<string, Crop>;

export type CropId = keyof typeof table;
export const CROPS: Readonly<Record<CropId, Crop>> = table;
export const CROP_IDS = idsOf(table);

/** Grow beds per Grow room level. */
export const BEDS_PER_LEVEL = 2;
