// Every item the crew makes, fences or uses, by tier.

import { idsOf } from "./table.ts";

/** `one` is the name of a single one, where it differs from `name`. */
export type Item = { readonly name: string; readonly one?: string; readonly tier: number };

const table = {
  coin: { name: "Coin", tier: 1 },
  "e-waste": { name: "E-waste", tier: 1 },
  runoff: { name: "Runoff", tier: 1 },
  handsets: { name: "Handsets", one: "Handset", tier: 1 },
  greens: { name: "Greens", tier: 1 },
  chips: { name: "Chips", one: "Chip", tier: 1 },
  water: { name: "Water", tier: 1 },
  burner: { name: "Burners", one: "Burner", tier: 1 },
  parts: { name: "Parts", tier: 1 },
  meal: { name: "Meals", one: "Meal", tier: 1 },
  data: { name: "Data", tier: 1 },
  implant: { name: "Implants", one: "Implant", tier: 1 },
  "stash-kit": { name: "Stash kits", one: "Stash kit", tier: 1 },
  "relay-kit": { name: "Relay kits", one: "Relay kit", tier: 1 },
  fiber: { name: "Fiber", tier: 2 },
  drives: { name: "Drives", one: "Drive", tier: 2 },
} as const satisfies Record<string, Item>;

export type ItemId = keyof typeof table;
export const ITEMS: Readonly<Record<ItemId, Item>> = table;
export const ITEM_IDS = idsOf(table);

export type Stack = { readonly item: ItemId; readonly amount: number };
