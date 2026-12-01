// The reader's deck: the shuffle's posts in order, related ones dug in after the post they came from, and where the reader is.

import type { Post } from "../../shared/types.ts";

export interface Item {
  readonly post: Post;
  /** Posts of the shuffle before it: what `shown` becomes once the reader gets here. */
  readonly before: number;
  /** The post it was dug from: its step back along the trail. */
  readonly from?: Item;
}

export interface Deck {
  readonly items: readonly Item[];
  /** The post on screen; `items.length` is the end. */
  readonly at: number;
  /** The furthest post reached, which a reload opens on. */
  readonly reached: number;
}

export const EMPTY: Deck = { items: [], at: 0, reached: 0 };

/** Whether `item` was dug from `from`, or from something dug from it. */
export const descends = (item: Item | undefined, from: Item): boolean =>
  item?.from !== undefined && (item.from === from || descends(item.from, from));

/** The posts that led to `item`, the first dug from first. */
export function trail(item: Item | undefined): Item[] {
  const steps: Item[] = [];
  for (let from = item?.from; from !== undefined; from = from.from) steps.unshift(from);
  return steps;
}

export const append = (deck: Deck, items: readonly Item[]): Deck => ({
  ...deck,
  items: [...deck.items, ...items],
});

export const move = (deck: Deck, at: number): Deck => ({
  ...deck,
  at,
  reached: Math.max(deck.reached, at),
});

/** `posts` after `from` and what was dug from it before; ones already in that stretch are left out. Unchanged when `from` is gone. */
export function insert(deck: Deck, from: Item, posts: readonly Post[]): Deck {
  const { items } = deck;
  const i = items.indexOf(from);
  if (i < 0) return deck;
  let end = i + 1;
  while (descends(items[end], from)) end++;
  const there = new Set(items.slice(0, end).map((item) => item.post.id));
  const dug = posts
    .filter((post) => !there.has(post.id))
    .map((post) => ({ post, before: from.before, from }));
  if (dug.length === 0) return deck;
  const shift = (n: number) => (n >= end ? n + dug.length : n);
  return {
    items: [...items.slice(0, end), ...dug, ...items.slice(end)],
    at: shift(deck.at),
    reached: shift(deck.reached),
  };
}

/** Esc's step back: to the post the one on screen was dug from, everything dug from that closed behind it. */
export function back(deck: Deck): { deck: Deck; to: Item } | undefined {
  const to = deck.items[deck.at]?.from;
  if (to === undefined) return undefined;
  const kept = deck.items.flatMap((item, i) => (descends(item, to) ? [] : [{ item, i }]));
  // the furthest reached stays the furthest kept post at or before it
  const reached = kept.filter(({ i }) => i <= deck.reached).length - 1;
  const items = kept.map(({ item }) => item);
  return { deck: { items, at: items.indexOf(to), reached }, to };
}
