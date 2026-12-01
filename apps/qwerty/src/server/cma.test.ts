import { expect, test } from "bun:test";
import { highlights, related, stillThere } from "./cma.ts";
import { fakeCleveland } from "./fakeCleveland.ts";

const all = async <T>(xs: AsyncIterable<T>) => {
  const out: T[] = [];
  for await (const x of xs) out.push(x);
  return out;
};

test("a highlight's text is its did-you-know, then its description, else its facts; only CC0 ones with a picture", async () => {
  expect(await all(highlights(fakeCleveland().fetch, () => false))).toEqual([
    {
      source: "cma",
      url: "https://clevelandart.org/art/1927.1984",
      title: "The Biglin Brothers Turning the Stake",
      text: "Rowing was among the most popular spectator sports in the U.S. during the 1870s. The Biglin brothers were the era’s best oarsmen.",
      image: "https://openaccess-cdn.clevelandart.org/1927.1984/1927.1984_web.jpg",
      credit: "Thomas Eakins (American, 1844–1916)",
      license: "CC0",
    },
    {
      source: "cma",
      url: "https://clevelandart.org/art/1930.331",
      title: "Nataraja, Shiva as the Lord of Dance",
      text: "South India, Tamil Nadu, Chola period (900–1200s). c. 1000. bronze.",
      image: "https://openaccess-cdn.clevelandart.org/1930.331/1930.331_web.jpg",
      credit: "South India, Tamil Nadu, Chola period (900–1200s)",
      license: "CC0",
    },
  ]);
});

test("highlights already kept aren't posted again", async () => {
  const posts = await all(
    highlights(fakeCleveland().fetch, (url) => url === "https://clevelandart.org/art/1927.1984"),
  );
  expect(posts.map((p) => p.title)).toEqual(["Nataraja, Shiva as the Lord of Dance"]);
});

test("more for a work is its artist's other works, or, with no artist named, its department's of its type", async () => {
  const titles = async (url: string) =>
    (await all(related(fakeCleveland().fetch, { url }))).map((p) => p.title);
  expect(await titles("https://clevelandart.org/art/1927.1984")).toEqual([
    "Photographs of a Standing Male",
  ]);
  expect(await titles("https://clevelandart.org/art/1930.331")).toEqual(["Standing Buddha"]);
});

test("a work is still there while the museum has it, CC0 with a picture", async () => {
  const urls = ["1927.1984", "1925.1", "1925.2", "1999.999"].map((a) => ({
    url: `https://clevelandart.org/art/${a}`,
  }));
  expect([...(await stillThere(fakeCleveland().fetch, urls))]).toEqual([
    "https://clevelandart.org/art/1927.1984",
  ]);
});
