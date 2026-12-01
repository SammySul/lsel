import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { BACKFILLED, images, related, stillThere } from "./earth.ts";
import { fakeNasa } from "./fakeNasa.ts";
import { Posts } from "./posts.ts";

const all = async <T>(xs: AsyncIterable<T>) => {
  const out: T[] = [];
  for await (const x of xs) out.push(x);
  return out;
};
const kept = () => new Posts(new Database(":memory:", { strict: true }));

test("only still images NASA made are kept, their story without captions, the credit its first sentence", async () => {
  expect(await all(images(fakeNasa().fetch, kept(), 3))).toEqual([
    {
      source: "earth",
      url: "https://science.nasa.gov/earth/earth-observatory/georgias-pecan-belt/",
      title: "Georgia’s Pecan Belt",
      text: "From the star of its namesake pie, the pecan hangs from the branches of Carya illinoinensis. The OLI on Landsat 8 captured this image.",
      image:
        "https://assets.science.nasa.gov/dynamicimage/assets/science/esd/eo/images/iotd/2026/georgias-pecan-belt/georgiapecans_oli_20261023.jpg?w=1440&h=1199&fit=clip",
      credit:
        "NASA Earth Observatory images by Lauren Dauphin, using Landsat data from the U.S. Geological Survey",
      license: "Public domain",
    },
    {
      source: "earth",
      url: "https://science.nasa.gov/earth/earth-observatory/alpenglow-bathes-himalayas-in-gold/",
      title: "Alpenglow Bathes Himalayas in Gold",
      text: "An astronaut photographed the peaks at sunset.",
      image:
        "https://assets.science.nasa.gov/dynamicimage/assets/science/esd/eo/images/iotd/2026/alpenglow/iss075e267074.jpg?w=1440&h=1199&fit=clip",
      credit: "Astronaut photograph ISS075-E-267074",
      license: "Public domain",
    },
  ]);
});

test("the first run reads every Image of the Day oldest first; later ones only the newest page", async () => {
  const posts = kept();
  const first = fakeNasa();
  await all(images(first.fetch, posts, 3));
  const pages = (asked: URL[]) =>
    asked.map(
      (u) =>
        `${u.pathname.split("/").at(-1)} ${u.searchParams.get("science-org")} ${u.searchParams.get("order")} ${u.searchParams.get("page")}`,
    );
  expect(pages(first.asked)).toEqual(["posts 22453 asc 1", "posts 22453 asc 2"]);
  expect(posts.done(BACKFILLED)).toBe(true);
  const later = fakeNasa();
  await all(images(later.fetch, posts, 3));
  expect(pages(later.asked)).toEqual(["posts 22453 desc 1"]);
});

test("more for an image is the Earth Observatory's search for its title, then its words", async () => {
  const { fetch, asked } = fakeNasa();
  const url =
    "https://science.nasa.gov/earth/earth-observatory/alpenglow-bathes-himalayas-in-gold/";
  const posts = await all(related(fetch, { url, title: "Pecan Orchards" }));
  expect(posts.map((p) => p.title)).toEqual(["Georgia’s Pecan Belt"]);
  expect(asked.map((u) => u.searchParams.get("search"))).toEqual([
    "Pecan Orchards",
    "Orchards",
    "Pecan",
  ]);
});

test("an image is still there while its page is, still NASA's alone", async () => {
  const urls = ["georgias-pecan-belt", "a-port-from-above", "gone-for-good"].map((slug) => ({
    url: `https://science.nasa.gov/earth/earth-observatory/${slug}/`,
  }));
  expect([...(await stillThere(fakeNasa().fetch, urls))]).toEqual([
    "https://science.nasa.gov/earth/earth-observatory/georgias-pecan-belt/",
  ]);
});
