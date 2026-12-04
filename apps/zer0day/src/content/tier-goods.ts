// Tiers 2 to 6's lifted goods, wiped into burners by the batch, and their crops, cooked into meals that last longer.

import { type Action, of, one } from "./action.ts";
import { ITEMS, type ItemId } from "./items.ts";

/** A bar as long as the tier's scavenging. */
const barMs = (tier: number) => (2 * tier + 2) * 1000;

/** A tier's goods lifted from pockets and kiosks, with access to the tier. */
const lift = (item: ItemId, level: number, tier: number, xp: number): Action => ({
  name: ITEMS[item].name,
  department: "lifting",
  level,
  tier,
  durationMs: barMs(tier),
  inputs: [],
  xp,
  result: one(item),
});

/** Two of a tier's lifted goods wiped into a batch of burners. */
const wipe = (item: ItemId, level: number, tier: number, xp: number, burners: number): Action => ({
  name: `Burners from ${ITEMS[item].name.toLowerCase()}`,
  department: "cleaning",
  level,
  tier,
  durationMs: barMs(tier),
  inputs: of([2, item]),
  xp,
  result: { kind: "items", outputs: of([burners, "burner"]) },
});

/** Two of a tier's crop and a water cooked into its meal. */
const cook = (crop: ItemId, meal: ItemId, level: number, tier: number, xp: number): Action => ({
  name: ITEMS[meal].name,
  department: "hydroponics",
  level,
  durationMs: barMs(tier),
  inputs: of([2, crop], [1, "water"]),
  xp,
  result: one(meal),
});

export const TIER_GOODS = {
  "lift-tablets": lift("tablets", 15, 2, 20),
  "lift-notebooks": lift("notebooks", 30, 3, 48),
  "lift-radios": lift("radios", 45, 4, 110),
  "lift-terminals": lift("terminals", 60, 5, 180),
  "lift-bot-cores": lift("bot-cores", 75, 6, 300),
  "tablet-burners": wipe("tablets", 16, 2, 20, 3),
  "notebook-burners": wipe("notebooks", 31, 3, 48, 5),
  "radio-burners": wipe("radios", 46, 4, 110, 8),
  "terminal-burners": wipe("terminals", 61, 5, 180, 12),
  "core-burners": wipe("bot-cores", 76, 6, 300, 20),
  "hearty-meals": cook("beans", "hearty-meal", 15, 2, 20),
  "square-meals": cook("grain", "square-meal", 30, 3, 48),
  "hot-meals": cook("peppers", "hot-meal", 45, 4, 110),
  "fresh-meals": cook("fruit", "fresh-meal", 60, 5, 180),
  feasts: cook("mushrooms", "feast", 75, 6, 300),
} as const satisfies Record<string, Action>;

/** What a crew member at work eats, best first, and the hours of work each keeps them fed. */
export const MEALS = [
  { item: "feast", hours: 6 },
  { item: "fresh-meal", hours: 5 },
  { item: "hot-meal", hours: 4 },
  { item: "square-meal", hours: 3 },
  { item: "hearty-meal", hours: 2 },
  { item: "meal", hours: 1 },
] as const satisfies readonly { item: ItemId; hours: number }[];
