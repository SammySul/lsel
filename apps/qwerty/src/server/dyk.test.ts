import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { archivePages, didYouKnow, hooks } from "./dyk.ts";
import { ARCHIVES, fakeWikipedia } from "./fakeWikipedia.ts";
import { Posts } from "./posts.ts";

const NOW = new Date("2026-11-29T12:00:00Z");

test("a hook reads as the archive shows it, its article the first bold link", () => {
  expect(hooks(ARCHIVES["Wikipedia:Did_you_know_archive"] ?? "")).toEqual([
    { title: "Octopus", text: "Did you know that the octopus has three hearts & blue blood?" },
    {
      title: "Hokusai sketch",
      text: "Did you know that Edo artist Hokusai's wave was printed “over 5,000 times”?",
    },
  ]);
});

test("the first fetch reads this month's page and the 60 months before", () => {
  const pages = archivePages(NOW);
  expect(pages.length).toBe(61);
  expect(pages.slice(0, 3)).toEqual([
    { page: "Wikipedia:Did_you_know_archive", final: false },
    { page: "Wikipedia:Did_you_know_archive/2026/November", final: false },
    { page: "Wikipedia:Did_you_know_archive/2026/October", final: true },
  ]);
  expect(pages.at(-1)).toEqual({
    page: "Wikipedia:Did_you_know_archive/2021/December",
    final: true,
  });
});

test("hooks become posts under their article's free image, following redirects", async () => {
  const posts = new Posts(new Database(":memory:", { strict: true }));
  const { fetch } = fakeWikipedia();
  const got = [];
  for await (const p of didYouKnow(fetch, posts, NOW)) got.push(p);
  expect(got.map((p) => [p.url, p.text, p.license])).toEqual([
    [
      "https://en.wikipedia.org/wiki/Octopus",
      "Did you know that the octopus has three hearts & blue blood?",
      "CC BY-SA 3.0",
    ],
    [
      "https://en.wikipedia.org/wiki/Hokusai",
      "Did you know that Edo artist Hokusai's wave was printed “over 5,000 times”?",
      "Public domain",
    ],
  ]);
});

test("a past month is read once for good; this month's page every time", async () => {
  const posts = new Posts(new Database(":memory:", { strict: true }));
  const { fetch, asked } = fakeWikipedia();
  for await (const _ of didYouKnow(fetch, posts, NOW));
  const reads = () => asked.filter((u) => u.includes("prop=text")).length;
  expect(reads()).toBe(61);
  for await (const _ of didYouKnow(fetch, posts, NOW));
  expect(reads()).toBe(63);
});
