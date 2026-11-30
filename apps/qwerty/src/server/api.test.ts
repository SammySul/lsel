import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Feed, Source } from "../shared/types.ts";
import { api } from "./api.ts";
import { fakeWikipedia } from "./fakeWikipedia.ts";
import { Media } from "./media.ts";
import { type NewPost, Posts } from "./posts.ts";

const post = (n: number, source: Source = "wikipedia"): NewPost => ({
  source,
  url: `https://en.wikipedia.org/wiki/Thing_${n}`,
  title: `Thing ${n}`,
  text: `Thing ${n} is a thing.`,
  image: `https://upload.wikimedia.org/thing-${n}.jpg`,
  credit: "Wikipedia",
  license: "CC BY-SA 4.0",
});

function setup(n: number) {
  const db = new Database(":memory:", { strict: true });
  const posts = new Posts(db);
  const media = new Media(
    db,
    mkdtempSync(join(tmpdir(), "qwerty-")),
    new Map([["upload.wikimedia.org", fakeWikipedia().fetch]]),
  );
  for (let i = 1; i <= n; i++) posts.add(post(i), i * 1000);
  const routes = api(posts, media, () => 42_000);
  const ask = async (path: string) => {
    const url = new URL(`http://qwerty.test${path}`);
    const res = await routes(new Request(url), url);
    if (res === undefined) throw new Error("no answer");
    return res;
  };
  const get = async (query: string) => {
    const res = await ask(`/api/feed?${query}`);
    return { status: res.status, body: (await res.json()) as Feed };
  };
  return { posts, get, ask };
}

test("pages of a shuffle go on where the last stopped, and never repeat", async () => {
  const { get } = setup(15);
  const first = await get("seed=abcdefgh&shown=0");
  const second = await get("seed=abcdefgh&shown=10");
  expect(first.body.posts.length).toBe(10);
  expect(second.body.posts.length).toBe(5);
  const ids = [...first.body.posts, ...second.body.posts].map((p) => p.id);
  expect(ids.toSorted((a, b) => a - b)).toEqual([
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
  ]);
  expect((await get("seed=abcdefgh&shown=15")).body.posts).toEqual([]);
});

test("since brings the posts added after it, newest first, besides the shuffle", async () => {
  const { get } = setup(5);
  const { body } = await get("seed=abcdefgh&shown=0&since=3000");
  expect(body.fresh.map((p) => p.title)).toEqual(["Thing 5", "Thing 4"]);
  expect(body.posts.length).toBe(5);
  expect((await get("seed=abcdefgh&shown=0")).body.fresh).toEqual([]);
});

test("the feed carries the server's clock, for the page's next since", async () => {
  const { get } = setup(1);
  expect((await get("seed=abcdefgh&shown=0")).body.now).toBe(42_000);
});

test("the manifest installs qwerty in the palette's base color", async () => {
  const { ask } = setup(0);
  const res = await ask("/manifest.webmanifest");
  expect(res.headers.get("Content-Type")).toBe("application/manifest+json");
  expect(await res.json()).toMatchObject({
    name: "qwerty",
    display: "standalone",
    background_color: "#0b0d0d",
    icons: [{ src: "/favicon.svg", sizes: "any", type: "image/svg+xml" }],
  });
});

test("a post comes back as it was kept", async () => {
  const { get } = setup(1);
  expect((await get("seed=abcdefgh&shown=0")).body.posts).toEqual([
    {
      id: 1,
      source: "wikipedia",
      url: "https://en.wikipedia.org/wiki/Thing_1",
      title: "Thing 1",
      text: "Thing 1 is a thing.",
      image: "https://upload.wikimedia.org/thing-1.jpg",
      credit: "Wikipedia",
      license: "CC BY-SA 4.0",
    },
  ]);
});

test("the same url is kept once", () => {
  const { posts } = setup(1);
  expect(posts.add(post(1), 9000)).toBe(false);
  expect(posts.add(post(2), 9000)).toBe(true);
});

test("a feed without a proper seed or offset is refused", async () => {
  const { get } = setup(1);
  expect((await get("seed=short&shown=0")).status).toBe(400);
  expect((await get("seed=abcdefgh&shown=-1")).status).toBe(400);
  expect((await get("seed=abcdefgh")).status).toBe(400);
});
