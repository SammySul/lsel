// The node map, generated from the game's seed.

import { type Owner, REGIONS } from "../content/factions.ts";
import { nextRandom } from "./rng.ts";

export type NodeId = number & { readonly __brand: "NodeId" };

export type NetNode = {
  readonly id: NodeId;
  readonly name: string;
  /** 1 to 6: which resources it has and how hard it is. */
  readonly tier: number;
  /** Where it sits on the map, in art pixels from the home node. */
  readonly x: number;
  readonly y: number;
  /** Who holds it when the game starts. */
  readonly holder: Owner;
  /** Its own seed, for whatever is drawn of it. */
  readonly seed: number;
  /** The nodes a link away. */
  readonly links: readonly NodeId[];
};

export type GameMap = { readonly nodes: readonly NetNode[] };

export const HOME = 0 as NodeId;

const COLUMN = 26;
const ROW = 20;

/** The 36 nodes of a game, a column per tier; every node has a link back toward home, so all of it can be reached. */
export function generateMap(seed: number): GameMap {
  // the map has its own generator, so drawing it never moves the game's
  let rng = (seed ^ 0x5ec70a) | 0;
  const random = () => {
    const next = nextRandom(rng);
    rng = next.rng;
    return next.value;
  };
  const jitter = (reach: number) => Math.round((random() * 2 - 1) * reach);

  type Draft = {
    name: string;
    tier: number;
    x: number;
    y: number;
    holder: Owner;
    links: Set<number>;
  };
  const columns: Draft[][] = [
    [{ name: "Home", tier: 1, x: 0, y: 0, holder: "you", links: new Set() }],
  ];
  REGIONS.forEach((region, index) => {
    const holders = [...region.holders];
    for (let i = holders.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const swap = holders[i] ?? "none";
      holders[i] = holders[j] ?? "none";
      holders[j] = swap;
    }
    columns.push(
      holders.map((holder, row) => ({
        name: `${region.node} ${row + 1}`,
        tier: index + 1,
        x: (index + 1) * COLUMN + jitter(4),
        y: Math.round((row - (holders.length - 1) / 2) * ROW) + jitter(5),
        holder,
        links: new Set<number>(),
      })),
    );
  });
  columns.push([
    {
      name: "Root",
      tier: 6,
      x: (REGIONS.length + 1) * COLUMN,
      y: 0,
      holder: "bots",
      links: new Set(),
    },
  ]);

  const drafts = columns.flat();
  const idOf = (draft: Draft) => drafts.indexOf(draft);
  const join = (a: Draft, b: Draft) => {
    a.links.add(idOf(b));
    b.links.add(idOf(a));
  };
  const nearest = (to: Draft, among: readonly Draft[]) =>
    [...among].sort((a, b) => Math.abs(a.y - to.y) - Math.abs(b.y - to.y));
  for (let c = 1; c < columns.length; c++) {
    const here = columns[c] ?? [];
    const before = columns[c - 1] ?? [];
    for (const node of here) {
      const [first, second] = nearest(node, before);
      if (first !== undefined) join(node, first);
      if (second !== undefined && random() < 0.4) join(node, second);
    }
    // nothing in the column before is a dead end
    for (const node of before) {
      const forward = here.some((other) => node.links.has(idOf(other)));
      const [first] = nearest(node, here);
      if (!forward && first !== undefined) join(node, first);
    }
    for (let row = 1; row < here.length; row++) {
      const a = here[row - 1];
      const b = here[row];
      if (a !== undefined && b !== undefined && random() < 0.35) join(a, b);
    }
  }

  return {
    nodes: drafts.map((draft, id) => ({
      id: id as NodeId,
      name: draft.name,
      tier: draft.tier,
      x: draft.x,
      y: draft.y,
      holder: draft.holder,
      seed: Math.imul(seed ^ (id + 1), 2654435761) >>> 0,
      links: [...draft.links].sort((a, b) => a - b) as NodeId[],
    })),
  };
}

let last: { seed: number; map: GameMap } | undefined;

/** The map of the game with this seed. It is never stored: the seed is. */
export function mapOf(seed: number): GameMap {
  if (last?.seed !== seed) last = { seed, map: generateMap(seed) };
  return last.map;
}

/** A node of a map. Ids come from the map itself, so the lookup cannot miss. */
export function nodeOf(map: GameMap, id: NodeId): NetNode {
  const node = map.nodes[id];
  if (node === undefined) throw new Error(`no node ${id} on this map`);
  return node;
}
