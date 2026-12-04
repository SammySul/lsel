// The views the middle column shows, and the items the top bar lists for each.

import { ACTION_IDS, ACTIONS } from "../../content/actions.ts";
import { CROP_IDS, CROPS } from "../../content/crops.ts";
import type { DepartmentId } from "../../content/departments.ts";
import type { ItemId } from "../../content/items.ts";

export type View = DepartmentId | "map" | "botnets" | "factions" | "inbox" | "log";

/** Every item a view works with: what its jobs take or make, and meals, which everyone eats. */
export function touchedBy(view: View): Set<ItemId> {
  if (view === "map") return new Set<ItemId>(["implant", "stash-kit", "relay-kit", "tripwire-kit"]);
  if (view === "botnets")
    return new Set<ItemId>([
      "burner",
      "patch",
      "board",
      "laptop",
      "tower",
      "rack",
      "cluster",
      "mainframe",
    ]);
  if (view === "factions") return new Set<ItemId>(["meal", "chips", "parts", "data"]);
  if (view === "inbox" || view === "log") return new Set<ItemId>();
  const items = new Set<ItemId>(["meal"]);
  for (const id of ACTION_IDS) {
    const { department, inputs, result } = ACTIONS[id];
    if (department !== view) continue;
    for (const { item } of inputs) items.add(item);
    if (result.kind === "items") for (const { item } of result.outputs) items.add(item);
    if (result.kind === "loot") for (const { item } of result.table) items.add(item);
  }
  if (view === "hydroponics") {
    for (const id of CROP_IDS) {
      items.add(CROPS[id].item);
      for (const { item } of CROPS[id].cost) items.add(item);
    }
  }
  return items;
}
