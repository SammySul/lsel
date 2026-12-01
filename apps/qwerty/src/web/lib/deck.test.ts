import { expect, test } from "bun:test";
import type { Post } from "../../shared/types.ts";
import {
  append,
  back,
  type Deck,
  descends,
  EMPTY,
  type Item,
  insert,
  move,
  trail,
} from "./deck.ts";

const post = (title: string, id: number): Post => ({
  id,
  source: "wikipedia",
  url: `https://en.wikipedia.org/wiki/${title}`,
  title,
  text: "",
  image: "",
  credit: "",
  license: "",
});
let ids = 0;
const posts = (...titles: string[]) => titles.map((t) => post(t, ++ids));
const shuffle = (...titles: string[]) =>
  append(
    EMPTY,
    posts(...titles).map((p, i) => ({ post: p, before: i })),
  );
const titles = (deck: Deck) => deck.items.map((i) => i.post.title);
const on = (deck: Deck) => deck.items[deck.at]?.post.title;
const item = (deck: Deck, title: string) => deck.items.find((i) => i.post.title === title) as Item;
/** What j shows from here on, to the end. */
const ahead = (deck: Deck) => deck.items.slice(deck.at + 1).map((i) => i.post.title);
const esc = (deck: Deck) => back(deck)?.deck ?? deck;

test("related posts go right after the post dug from, and the reader steps onto the first", () => {
  let d = shuffle("Octopus", "Moon", "Bee");
  d = insert(d, item(d, "Octopus"), posts("Squid", "Ink"));
  expect(titles(d)).toEqual(["Octopus", "Squid", "Ink", "Moon", "Bee"]);
  d = move(d, 1);
  expect(trail(d.items[d.at]).map((i) => i.post.title)).toEqual(["Octopus"]);
});

test("Esc all the way back closes the hole: j goes on with the shuffle, not the related posts", () => {
  let d = shuffle("Octopus", "Moon", "Bee");
  d = insert(d, item(d, "Octopus"), posts("Squid", "Ink"));
  d = move(d, 1);
  d = esc(d);
  expect(on(d)).toBe("Octopus");
  expect(ahead(d)).toEqual(["Moon", "Bee"]);
});

test("Esc from a related post's own related one closes only that branch; its siblings stay", () => {
  let d = shuffle("Octopus", "Moon");
  d = insert(d, item(d, "Octopus"), posts("Squid", "Ink"));
  d = move(d, 1);
  d = insert(d, item(d, "Squid"), posts("Kraken", "Cuttlefish"));
  d = move(d, 2);
  expect(titles(d)).toEqual(["Octopus", "Squid", "Kraken", "Cuttlefish", "Ink", "Moon"]);
  expect(trail(d.items[d.at]).map((i) => i.post.title)).toEqual(["Octopus", "Squid"]);
  d = esc(d);
  expect(on(d)).toBe("Squid");
  expect(ahead(d)).toEqual(["Ink", "Moon"]);
  d = esc(d);
  expect(on(d)).toBe("Octopus");
  expect(ahead(d)).toEqual(["Moon"]);
  // nothing left to step back to
  expect(back(d)).toBeUndefined();
});

test("Esc from the last related post goes back to where it came from, not the post before it", () => {
  let d = shuffle("Octopus", "Moon");
  d = insert(d, item(d, "Octopus"), posts("Squid", "Ink"));
  d = move(d, 2);
  d = esc(d);
  expect(on(d)).toBe("Octopus");
});

test("answers arriving later go after what was dug before, theirs included; repeats are left out", () => {
  let d = shuffle("Octopus", "Moon");
  const octopus = item(d, "Octopus");
  const [squid, ink] = posts("Squid", "Ink");
  d = insert(d, octopus, [squid as Post]);
  d = insert(d, item(d, "Squid"), posts("Kraken"));
  // the poll hands out everything so far each time
  d = insert(d, octopus, [squid as Post, ink as Post]);
  expect(titles(d)).toEqual(["Octopus", "Squid", "Kraken", "Ink", "Moon"]);
});

test("an answer for a closed branch changes nothing", () => {
  let d = shuffle("Octopus", "Moon");
  d = insert(d, item(d, "Octopus"), posts("Squid"));
  const squid = item(d, "Squid");
  d = move(d, 1);
  d = esc(d);
  expect(insert(d, squid, posts("Kraken"))).toBe(d);
});

test("the place a reload opens on stays on the furthest shuffle post reached", () => {
  let d = shuffle("Octopus", "Moon", "Bee");
  d = move(d, 2);
  d = move(d, 0);
  d = insert(d, item(d, "Octopus"), posts("Squid", "Ink"));
  // inserting before it shifts it along
  expect(d.items[d.reached]?.post.title).toBe("Bee");
  d = move(d, 1);
  d = esc(d);
  expect(d.items[d.reached]?.post.title).toBe("Bee");
});

test("reaching into a hole and closing it leaves the place on the post dug from", () => {
  let d = shuffle("Octopus", "Moon");
  d = insert(d, item(d, "Octopus"), posts("Squid", "Ink"));
  d = move(d, 2);
  d = esc(d);
  expect(d.items[d.reached]?.post.title).toBe("Octopus");
});

test("any mix of digs, moves and Esc keeps the shuffle whole and in order, and never strands the reader", () => {
  // a seeded generator, so a failure is the same run each time
  let seed = 7;
  const random = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed % n;
  };
  for (let run = 0; run < 300; run++) {
    let d = shuffle("A", "B", "C", "D", "E");
    const order = titles(d);
    for (let step = 0; step < 40; step++) {
      const pick = random(4);
      if (pick === 0) {
        const from = d.items[d.at];
        if (from !== undefined)
          d = insert(d, from, posts(`${from.post.title}.x`, `${from.post.title}.y`));
      } else if (pick === 1) {
        d = move(d, Math.min(d.at + 1, d.items.length - 1));
      } else if (pick === 2) {
        d = move(d, Math.max(d.at - 1, 0));
      } else {
        const stepped = back(d);
        if (stepped !== undefined) {
          d = stepped.deck;
          // closed behind: nothing after the post stepped back to was dug from it
          expect(descends(d.items[d.at + 1], stepped.to)).toBe(false);
        }
      }
      expect(d.items.filter((i) => i.from === undefined).map((i) => i.post.title)).toEqual(order);
      expect(d.at).toBeGreaterThanOrEqual(0);
      expect(d.at).toBeLessThan(d.items.length);
      expect(d.reached).toBeGreaterThanOrEqual(d.at);
      expect(d.reached).toBeLessThan(d.items.length);
      // each related post sits after the post it was dug from
      for (const [i, it] of d.items.entries()) {
        if (it.from !== undefined) expect(d.items.indexOf(it.from)).toBeLessThan(i);
      }
    }
  }
});
