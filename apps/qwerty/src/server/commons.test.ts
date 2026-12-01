import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { BACKFILLED, featuredPictures, related, stillThere } from "./commons.ts";
import { fakeCommons } from "./fakeCommons.ts";
import { Posts } from "./posts.ts";

const NOW = new Date("2026-11-30T12:00:00Z");

const all = async <T>(xs: AsyncIterable<T>) => {
  const out: T[] = [];
  for await (const x of xs) out.push(x);
  return out;
};
const kept = () => new Posts(new Database(":memory:", { strict: true }));

test("a featured picture becomes its English description under it, credited as its license asks", async () => {
  const [first] = await all(featuredPictures(fakeCommons().fetch, kept(), NOW));
  expect(first).toEqual({
    source: "commons",
    url: "https://commons.wikimedia.org/wiki/File:Greater_flamingos_in_Lake_Maharlou.jpg",
    title: "Greater flamingos in Lake Maharlou",
    text: "An aerial view of flamingos & their lake.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Greater_flamingos_in_Lake_Maharlou.jpg/1280px-Greater_flamingos_in_Lake_Maharlou.jpg",
    credit: "Hossein pourakbarian",
    license: "CC BY-SA 4.0",
  });
});

test("only still images, free and described in English, are kept; a nameless one is titled by its file", async () => {
  const posts = await all(featuredPictures(fakeCommons().fetch, kept(), NOW));
  expect(posts.map((p) => [p.title, p.credit, p.license])).toEqual([
    ["Greater flamingos in Lake Maharlou", "Hossein pourakbarian", "CC BY-SA 4.0"],
    ["Alaska peaks", "Unknown", "CC0"],
    ["Old map", "Unknown cartographer", "Public domain"],
  ]);
});

test("the first run reads the whole category; later ones only its last 30 days", async () => {
  const posts = kept();
  const first = fakeCommons();
  await all(featuredPictures(first.fetch, posts, NOW));
  expect(first.asked.length).toBe(3);
  expect(first.asked.map((u) => u.searchParams.get("gcmend"))).toEqual([null, null, null]);
  expect(posts.done(BACKFILLED)).toBe(true);
  const later = fakeCommons();
  await all(featuredPictures(later.fetch, posts, NOW));
  // three pictures joined in those 30 days: two answers of two
  expect(later.asked.map((u) => u.searchParams.get("gcmend"))).toEqual([
    "2026-10-31T12:00:00.000Z",
    "2026-10-31T12:00:00.000Z",
  ]);
});

test("a first run cut short reads everything again next time", async () => {
  const posts = kept();
  const pictures = featuredPictures(fakeCommons().fetch, posts, NOW);
  await pictures.next();
  await pictures.return(undefined);
  expect(posts.done(BACKFILLED)).toBe(false);
});

test("a picture already kept isn't given again", async () => {
  const posts = kept();
  for (const p of await all(featuredPictures(fakeCommons().fetch, posts, NOW))) posts.add(p, 1);
  expect(await all(featuredPictures(fakeCommons().fetch, posts, NOW))).toEqual([]);
});

test("more for a picture is the others in its featured categories, subjects before makers", async () => {
  const { fetch, asked } = fakeCommons();
  const url = "https://commons.wikimedia.org/wiki/File:Greater_flamingos_in_Lake_Maharlou.jpg";
  const posts = await all(related(fetch, { url }));
  expect(posts.map((p) => p.title)).toEqual(["Old map", "Alaska peaks"]);
  expect(asked.slice(1).map((u) => u.searchParams.get("gcmtitle"))).toEqual([
    "Category:Featured pictures of birds",
    "Category:Featured pictures by User:Hossein",
  ]);
});

test("a picture is still there while its file is, free and described in English", async () => {
  const urls = ["Alaska_peaks.jpg", "Logo.svg", "Deleted.jpg"].map((f) => ({
    url: `https://commons.wikimedia.org/wiki/File:${f}`,
  }));
  expect([...(await stillThere(fakeCommons().fetch, urls))]).toEqual([
    "https://commons.wikimedia.org/wiki/File:Alaska_peaks.jpg",
  ]);
});
