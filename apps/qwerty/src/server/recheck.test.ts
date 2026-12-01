import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import type { Post } from "../shared/types.ts";
import { type NewPost, Posts } from "./posts.ts";
import { recheck } from "./recheck.ts";
import { UpstreamError } from "./upstream.ts";

const DAY = 24 * 60 * 60 * 1000;
const post = (n: number): NewPost => ({
  source: "met",
  url: `https://www.metmuseum.org/art/collection/search/${n}`,
  title: `Thing ${n}`,
  text: "A thing.",
  image: `https://images.metmuseum.org/${n}.jpg`,
  credit: "Someone",
  license: "Public domain",
});

function kept(n: number) {
  const posts = new Posts(new Database(":memory:", { strict: true }));
  for (let i = 1; i <= n; i++) posts.add(post(i), i);
  return posts;
}
const titles = (posts: Posts) => posts.due("met", 100).map((p) => p.title);
const asked: string[][] = [];
const still =
  (...gone: number[]) =>
  async (due: readonly Post[]) => {
    asked.push(due.map((p) => p.title));
    return new Set(due.filter((p) => !gone.includes(p.id)).map((p) => p.url));
  };

test("a day checks a 30th of a source, longest unchecked first, and removes what it no longer has", async () => {
  const posts = kept(62);
  asked.length = 0;
  expect(await recheck(posts, { met: still(2) }, () => 100 * DAY)).toEqual({
    met: { checked: 3, removed: 1 },
  });
  expect(asked).toEqual([["Thing 1", "Thing 2", "Thing 3"]]);
  expect(posts.count("met")).toBe(61);
  // the next day goes on where this one stopped
  await recheck(posts, { met: still() }, () => 101 * DAY);
  expect(asked[1]).toEqual(["Thing 4", "Thing 5", "Thing 6"]);
  expect(titles(posts).slice(-5)).toEqual(["Thing 1", "Thing 3", "Thing 4", "Thing 5", "Thing 6"]);
});

test("a source that fails removes nothing and is asked about the same posts next time", async () => {
  const posts = kept(30);
  const lines: string[] = [];
  const failing = async () => {
    throw new UpstreamError("The Met", "unavailable", "HTTP 503");
  };
  expect(
    await recheck(
      posts,
      { met: failing },
      () => DAY,
      (l) => lines.push(l),
    ),
  ).toEqual({
    met: { checked: 0, removed: 0 },
  });
  expect(lines).toEqual(["met: The Met did not answer: HTTP 503"]);
  expect(titles(posts)[0]).toBe("Thing 1");
});

test("a source dropping more than half at once is taken for changed, not emptied", async () => {
  const posts = kept(60);
  const lines: string[] = [];
  await recheck(
    posts,
    { met: still(1, 2) },
    () => DAY,
    (l) => lines.push(l),
  );
  expect(lines).toEqual(["met: 2 of 2 gone at once; nothing removed"]);
  expect(posts.count("met")).toBe(60);
});
