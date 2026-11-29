// The feed's order: one seeded shuffle per reader, sources taking turns, so a seed and an offset are all a reader keeps.

import type { Source } from "../shared/types.ts";

// The two museums share a turn: their pools are small and alike.
const TURNS: readonly (readonly Source[])[] = [
  ["wikipedia"],
  ["commons"],
  ["met", "aic"],
  ["nasa"],
  ["inaturalist"],
];

export interface Dealt {
  readonly id: number;
  readonly source: Source;
}

const rank = (seed: string, id: number) => Bun.hash.wyhash(`${seed}:${id}`);

/** Every id once, in the seed's order: within a turn by hash, the turns in a fixed round; a turn that runs out drops out. */
export function deal(posts: readonly Dealt[], seed: string): number[] {
  const piles = TURNS.map((sources) =>
    posts
      .filter((p) => sources.includes(p.source))
      .map((p) => ({ id: p.id, rank: rank(seed, p.id) }))
      .sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : a.id - b.id))
      .map((p) => p.id),
  );
  const order: number[] = [];
  for (let i = 0; order.length < posts.length; i++) {
    for (const pile of piles) {
      const id = pile[i];
      if (id !== undefined) order.push(id);
    }
  }
  return order;
}
