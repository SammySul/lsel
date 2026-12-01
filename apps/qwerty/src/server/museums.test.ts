import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { aicFetch, related as aicRelated, stillThere as aicStill, boosted } from "./aic.ts";
import { fakeMuseums } from "./fakeMuseums.ts";
import { highlights, related as metRelated, stillThere as metStill } from "./met.ts";
import { Posts } from "./posts.ts";

const all = async <T>(xs: AsyncIterable<T>) => {
  const out: T[] = [];
  for await (const x of xs) out.push(x);
  return out;
};
const kept = () => new Posts(new Database(":memory:", { strict: true }));

test("a Met highlight's text is its maker, date and medium; only public-domain ones with an image are kept", async () => {
  expect(await all(highlights(fakeMuseums().fetch, kept(), 2))).toEqual([
    {
      source: "met",
      url: "https://www.metmuseum.org/art/collection/search/10065",
      title: "Repose",
      text: "John White Alexander (American, Allegheny, Pennsylvania 1856–1915 New York). 1895. Oil on canvas.",
      image: "https://images.metmuseum.org/CRDImages/ad/web-large/DT10065.jpg",
      credit: "John White Alexander",
      license: "Public domain",
    },
    {
      source: "met",
      url: "https://www.metmuseum.org/art/collection/search/544442",
      title: "Hippopotamus",
      text: "Egyptian. ca. 1961–1878 B.C. Faience.",
      image: "https://images.metmuseum.org/CRDImages/ad/web-large/DT544442.jpg",
      credit: "Egyptian",
      license: "Public domain",
    },
  ]);
});

test("the Met's search is read page by page; each object, kept or not, is asked about once ever", async () => {
  const posts = kept();
  const first = fakeMuseums();
  await all(highlights(first.fetch, posts, 2));
  const paths = (asked: URL[]) =>
    asked.map((u) => u.pathname.split("/").slice(-2).join("/") + u.search);
  expect(paths(first.asked)).toEqual([
    "v1.1/search?isHighlight=true&hasImages=true&q=*&offset=0&limit=2",
    "v1.1/search?isHighlight=true&hasImages=true&q=*&offset=2&limit=2",
    "objects/10065",
    "objects/10127",
    "objects/544442",
    "objects/999999999",
  ]);
  const later = fakeMuseums();
  expect(await all(highlights(later.fetch, posts, 2))).toEqual([]);
  expect(paths(later.asked).filter((p) => p.startsWith("objects/"))).toEqual([]);
});

test("an Art Institute work reads its own description, else its short one, else its facts", async () => {
  const posts = await all(boosted(aicFetch(fakeMuseums().fetch), () => false, 3));
  expect(posts.map((p) => [p.title, p.text, p.credit])).toEqual([
    [
      "The Bedroom",
      "Perhaps the most famous depiction of a bedroom in Western art history. It is the second version.",
      "Vincent van Gogh (Dutch, 1853–1890)",
    ],
    [
      "Buddha Shakyamuni Seated in Meditation (Dhyanamudra)",
      "Seated in a posture called the lotus.",
      "India, Nagapattinam, Tamil Nadu",
    ],
    [
      "Nighthawks",
      "Edward Hopper (American, 1882–1967). 1942. Oil on canvas.",
      "Edward Hopper (American, 1882–1967)",
    ],
  ]);
  expect(posts[0]?.image).toBe("https://www.artic.edu/iiif/2/img-28560/full/843,/0/default.jpg");
  expect(posts[0]?.url).toBe("https://www.artic.edu/artworks/28560");
});

test("the Art Institute's pages are all read, works already kept skipped", async () => {
  const { fetch, asked } = fakeMuseums();
  const kept = (url: string) => url === "https://www.artic.edu/artworks/28560";
  const posts = await all(boosted(aicFetch(fetch), kept, 3));
  expect(posts.map((p) => p.title)).toEqual([
    "Buddha Shakyamuni Seated in Meditation (Dhyanamudra)",
    "Nighthawks",
  ]);
  expect(asked.map((u) => u.searchParams.get("page"))).toEqual(["1", "2"]);
});

test("without its header the Art Institute refuses, and says so", async () => {
  await expect(all(boosted(fakeMuseums().fetch, () => false))).rejects.toThrow(
    "The Art Institute of Chicago did not answer: HTTP 403",
  );
});

test("more for a Met object is its maker's other works, then its department's highlights", async () => {
  const { fetch, asked } = fakeMuseums();
  const url = "https://www.metmuseum.org/art/collection/search/10065";
  const posts = await all(metRelated(fetch, { url }));
  // Chase's portrait of Alexander is found by the search, but isn't by him; Ernesta isn't public domain
  expect(posts.map((p) => p.title)).toEqual(["The Ring", "Hippopotamus"]);
  expect(
    asked.filter((u) => u.pathname.includes("/objects/")).map((u) => u.pathname.split("/").at(-1)),
  ).toEqual(["10065", "10066", "20000", "10127", "544442"]);
});

test("more for an Art Institute work is the artist's other public-domain works, boosted or not", async () => {
  const posts = await all(
    aicRelated(aicFetch(fakeMuseums().fetch), { url: "https://www.artic.edu/artworks/28560" }),
  );
  expect(posts.map((p) => [p.title, p.url])).toEqual([
    ["Self-Portrait", "https://www.artic.edu/artworks/80607"],
  ]);
});

test("a Met object is still there while it is public domain with an image", async () => {
  const urls = [10065, 10127, 999999999].map((id) => ({
    url: `https://www.metmuseum.org/art/collection/search/${id}`,
  }));
  expect([...(await metStill(fakeMuseums().fetch, urls))]).toEqual([
    "https://www.metmuseum.org/art/collection/search/10065",
  ]);
});

test("Art Institute works are asked about together; one gone, private or without an image isn't there", async () => {
  const { fetch, asked } = fakeMuseums();
  const urls = [28560, 80608, 5, 404].map((id) => ({
    url: `https://www.artic.edu/artworks/${id}`,
  }));
  expect([...(await aicStill(aicFetch(fetch), urls))]).toEqual([
    "https://www.artic.edu/artworks/28560",
  ]);
  expect(asked.map((u) => u.searchParams.get("ids"))).toEqual(["28560,80608,5,404"]);
});
