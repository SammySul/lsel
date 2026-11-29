import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { fakeWikipedia } from "./fakeWikipedia.ts";
import { refresh } from "./fetcher.ts";
import { Posts } from "./posts.ts";
import { featured } from "./wikipedia.ts";

const all = async <T>(xs: AsyncIterable<T>) => {
  const out: T[] = [];
  for await (const x of xs) out.push(x);
  return out;
};

test("a featured article becomes its intro's first paragraph under its free lead image", async () => {
  const { fetch } = fakeWikipedia();
  expect(await all(featured(fetch, () => false))).toEqual([
    {
      source: "wikipedia",
      url: "https://en.wikipedia.org/wiki/Octopus",
      title: "Octopus",
      text: "An octopus is a soft-bodied, eight-limbed mollusc of the order Octopoda.",
      image:
        "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Octopus2.jpg/1280px-Octopus2.jpg",
      credit: "Albert Kok",
      license: "CC BY-SA 3.0",
    },
    {
      source: "wikipedia",
      url: "https://en.wikipedia.org/wiki/Hokusai",
      title: "Hokusai",
      text: "Katsushika Hokusai was a Japanese ukiyo-e artist of the Edo period.",
      image:
        "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Hokusai_as_an_old_man.jpg/1280px-Hokusai_as_an_old_man.jpg",
      credit: "Unknown",
      license: "Public domain",
    },
  ]);
});

test("articles already kept aren't asked about again", async () => {
  const { fetch, asked } = fakeWikipedia();
  const kept = (url: string) => url !== "https://en.wikipedia.org/wiki/Hokusai";
  expect((await all(featured(fetch, kept))).map((p) => p.title)).toEqual(["Hokusai"]);
  const queried = asked.filter((u) => u.includes("extracts"));
  expect(queried.map((u) => new URL(u).searchParams.get("titles"))).toEqual(["Hokusai"]);
});

test("a source that fails is logged, and the others still fetch", async () => {
  const posts = new Posts(new Database(":memory:", { strict: true }));
  const { fetch } = fakeWikipedia();
  const lines: string[] = [];
  const added = await refresh(
    posts,
    {
      broken: () =>
        featured(
          async () => new Response("down", { status: 503 }),
          () => false,
        ),
      wikipedia: (kept) => featured(fetch, (u) => kept.has(u)),
    },
    () => 1000,
    (l) => lines.push(l),
  );
  expect(added).toEqual({ broken: 0, wikipedia: 2 });
  expect(lines).toEqual(["broken: Wikipedia did not answer: HTTP 503"]);
  expect(
    await refresh(posts, { wikipedia: (kept) => featured(fetch, (u) => kept.has(u)) }, () => 2000),
  ).toEqual({
    wikipedia: 0,
  });
});
