import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Feed, type More as MoreAnswer, SOURCES, type Source } from "../shared/types.ts";
import { api } from "./api.ts";
import { fakeWikipedia } from "./fakeWikipedia.ts";
import { Media } from "./media.ts";
import { More, type Related } from "./more.ts";
import { type NewPost, Posts } from "./posts.ts";
import { UpstreamError } from "./upstream.ts";

const post = (n: number, source: Source = "wikipedia"): NewPost => ({
  source,
  url: `https://en.wikipedia.org/wiki/Thing_${n}`,
  title: `Thing ${n}`,
  text: `Thing ${n} is a thing.`,
  image: `https://upload.wikimedia.org/thing-${n}.jpg`,
  credit: "Wikipedia",
  license: "CC BY-SA 4.0",
});

const nothing: Related = async function* () {};

function setup(n: number, wikipedia: Related = nothing) {
  const db = new Database(":memory:", { strict: true });
  const posts = new Posts(db);
  const media = new Media(
    db,
    mkdtempSync(join(tmpdir(), "qwerty-")),
    new Map([["upload.wikimedia.org", fakeWikipedia().fetch]]),
  );
  for (let i = 1; i <= n; i++) posts.add(post(i), i * 1000);
  const related = { ...Object.fromEntries(SOURCES.map((s) => [s, nothing])), wikipedia };
  const more = new More(posts, related as Record<Source, Related>, () => 42_000);
  const routes = api(posts, media, more, () => 42_000);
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
  const askMore = async (query: string) => {
    const res = await ask(`/api/more?${query}`);
    return { status: res.status, body: (await res.json()) as MoreAnswer };
  };
  /** Asks again, as the page does, until nothing is pending. */
  const settled = async (id: number) => {
    for (;;) {
      const { body } = await askMore(`post=${id}`);
      if (!body.pending) return body;
      await Bun.sleep(1);
    }
  };
  return { posts, get, ask, askMore, settled };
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

test("since brings the posts added after it besides the shuffle, sources taking turns even when one fetch added them all", async () => {
  const { get, posts } = setup(5);
  // a day's fetch: one source's posts all together, then another's
  for (let i = 6; i <= 9; i++) posts.add(post(i, "met"), 4000 + i);
  for (let i = 10; i <= 11; i++) posts.add(post(i, "commons"), 5000 + i);
  const { body } = await get("seed=abcdefgh&shown=0&since=3000");
  expect(body.fresh.map((p) => p.source)).toEqual([
    "wikipedia",
    "commons",
    "met",
    "wikipedia",
    "commons",
    "met",
    "met",
    "met",
  ]);
  expect(body.fresh.map((p) => p.title).toSorted()).toEqual(
    [
      "Thing 4",
      "Thing 5",
      "Thing 6",
      "Thing 7",
      "Thing 8",
      "Thing 9",
      "Thing 10",
      "Thing 11",
    ].toSorted(),
  );
  expect(body.posts.length).toBe(10);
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

test("more hands out what has arrived, then the rest; related posts are kept like any other", async () => {
  let release = () => {};
  const gate = new Promise<void>((r) => {
    release = r;
  });
  const { askMore, settled, posts } = setup(1, async function* () {
    yield post(2);
    await gate;
    yield post(3);
  });
  // the first ask starts the asking
  expect((await askMore("post=1")).body).toEqual({ posts: [], pending: true });
  await Bun.sleep(1);
  const first = await askMore("post=1");
  expect(first.body).toEqual({ posts: [{ id: 2, ...post(2) }], pending: true });
  release();
  expect((await settled(1)).posts.map((p) => p.title)).toEqual(["Thing 2", "Thing 3"]);
  expect(posts.has(post(3).url)).toBe(true);
});

test("more stops at five, leaves out the post itself and repeats, and asks the source once", async () => {
  let asked = 0;
  const { settled } = setup(1, async function* () {
    asked++;
    for (const n of [1, 2, 2, 3, 4, 5, 6, 7, 8]) yield post(n);
  });
  const { posts } = await settled(1);
  expect(posts.map((p) => p.title)).toEqual([
    "Thing 2",
    "Thing 3",
    "Thing 4",
    "Thing 5",
    "Thing 6",
  ]);
  await settled(1);
  expect(asked).toBe(1);
});

test("a source failing mid-way leaves what arrived and says what went wrong, once: then it's asked again", async () => {
  let asked = 0;
  const { settled } = setup(1, async function* () {
    asked++;
    yield post(2);
    throw new UpstreamError("Wikipedia", "unavailable", "HTTP 503");
  });
  expect(await settled(1)).toEqual({
    posts: [{ id: 2, ...post(2) }],
    pending: false,
    error: "Wikipedia did not answer: HTTP 503",
  });
  await settled(1);
  expect(asked).toBe(2);
});

test("more for an unknown post is a 404, without a post a 400", async () => {
  const { askMore } = setup(1);
  expect((await askMore("post=99")).status).toBe(404);
  expect((await askMore("post=x")).status).toBe(400);
  expect((await askMore("")).status).toBe(400);
});
