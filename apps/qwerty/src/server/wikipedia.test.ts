import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { fakeWikipedia } from "./fakeWikipedia.ts";
import { refresh } from "./fetcher.ts";
import { Posts } from "./posts.ts";
import { boldLinks, featured, related, stillThere, unusual } from "./wikipedia.ts";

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

test("more for an article is what its lead's prose links to, in order, redirects followed, once each", async () => {
  const { fetch, asked } = fakeWikipedia();
  const posts = await all(related(fetch, { url: "https://en.wikipedia.org/wiki/Octopus" }));
  const titles = asked
    .map((u) => new URL(u).searchParams)
    .filter((q) => q.get("prop") === "extracts|pageimages");
  expect(titles.map((q) => q.get("titles"))).toEqual(["Hokusai sketch|Some band|Edo|No picture"]);
  // Some band's logo isn't free, Edo isn't there, No picture has none
  expect(posts.map((p) => [p.title, p.url])).toEqual([
    ["Hokusai", "https://en.wikipedia.org/wiki/Hokusai"],
  ]);
});

test("an article is still there under its own title with a free lead image; a moved one isn't", async () => {
  const urls = ["Octopus", "Hokusai_sketch", "Some_band", "Gone"].map((t) => ({
    url: `https://en.wikipedia.org/wiki/${t}`,
  }));
  expect([...(await stillThere(fakeWikipedia().fetch, urls))]).toEqual([
    "https://en.wikipedia.org/wiki/Octopus",
  ]);
});

test("an unusual-articles section's entries are its bold links, not the links in their quips or other namespaces", () => {
  expect(
    boldLinks(
      "| '''[[Bacon ice cream]]'''\n| The [[ice cream|world's]] greatest.\n| {{icon|GA}} '''[[Balut (food)|Balut]]'''\n| '''[[Talk:Talk]]'''\n| '''[[:Category:Cats]]'''\n| '''[[Bacon ice cream]]'''",
    ),
  ).toEqual(["Bacon ice cream", "Balut (food)"]);
});

test("the unusual articles are every section's entries with a free lead image, those kept skipped", async () => {
  const { fetch, asked } = fakeWikipedia();
  expect(await all(unusual(fetch, () => false))).toEqual([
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
  expect(asked.map((u) => new URL(u).searchParams.get("titles"))).toContain(
    "Octopus|Hokusai sketch|No picture",
  );
  const later = await all(
    unusual(fakeWikipedia().fetch, (url) => url === "https://en.wikipedia.org/wiki/Octopus"),
  );
  expect(later.map((p) => p.title)).toEqual(["Hokusai"]);
});
