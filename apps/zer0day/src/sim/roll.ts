// The game's rolls: each one moves the generator kept in the state.

import type { Stack } from "../content/items.ts";
import { nextRandom } from "./rng.ts";
import type { GameState } from "./state.ts";

/** The next roll of the game's generator, 0 to under 1. */
export function random(state: GameState): number {
  const { value, rng } = nextRandom(state.rng);
  state.rng = rng;
  return value;
}

/** One stack from a loot table, by weight. */
export function pick(
  state: GameState,
  table: readonly (Stack & { readonly weight: number })[],
): Stack {
  const total = table.reduce((sum, entry) => sum + entry.weight, 0);
  let at = random(state) * total;
  for (const entry of table) {
    at -= entry.weight;
    if (at < 0) return entry;
  }
  return table[table.length - 1] ?? { item: "e-waste", amount: 0 };
}
