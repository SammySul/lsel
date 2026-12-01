import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { fakeNasa } from "./fakeNasa.ts";
import { BACKFILLED, pictures, related, stillThere } from "./nasa.ts";
import { Posts } from "./posts.ts";
import { titleWords } from "./science.ts";

const all = async <T>(xs: AsyncIterable<T>) => {
  const out: T[] = [];
  for await (const x of xs) out.push(x);
  return out;
};
const kept = () => new Posts(new Database(":memory:", { strict: true }));

test("only still images credited to NASA, with no copyright anywhere in the credit, are kept", async () => {
  expect(await all(pictures(fakeNasa().fetch, kept(), 4))).toEqual([
    {
      source: "nasa",
      url: "https://science.nasa.gov/image-article/apod-1999-july-25-the-cygnus-loop/",
      title: "The Cygnus Loop",
      text: "Shock waves from a supernova explosion plow through space.",
      image:
        "https://assets.science.nasa.gov/dynamicimage/assets/science/cds/apod/apod/1999/july/cygnusloop_hst.jpg?w=982&h=575&fit=clip",
      credit: "J. Hester (ASU), NASA",
      license: "Public domain",
    },
    {
      source: "nasa",
      url: "https://science.nasa.gov/image-article/apod-1999-july-27-hawaii/",
      title: "Hawaii",
      text: "Aloha! The Hawaiian Island archipelago is visible in this photo.",
      image:
        "https://assets.science.nasa.gov/dynamicimage/assets/science/cds/apod/apod/1999/july/hawaii_sts26.jpg?w=982&h=575&fit=clip",
      credit: "STS-26 Crew, NASA",
      license: "Public domain",
    },
    {
      source: "nasa",
      url: "https://science.nasa.gov/image-article/apod-2026-february-7-crescent-enceladus/",
      title: "Crescent Enceladus",
      text: "Enceladus is a crescent in this view from Cassini.",
      image:
        "https://assets.science.nasa.gov/dynamicimage/assets/science/cds/apod/apod/2026/february/crescent_enceladus.jpg?w=982&h=575&fit=clip",
      credit: "Cassini Imaging Team, SSI, JPL, ESA, NASA",
      license: "Public domain",
    },
    {
      source: "nasa",
      url: "https://science.nasa.gov/image-article/apod-2026-november-5-enceladus-in-silhouette/",
      title: "Enceladus in Silhouette",
      text: "One of our Solar System’s most tantalizing worlds, Enceladus is backlit by the Sun. Pandora is faintly lit by Saturnlight.",
      image:
        "https://assets.science.nasa.gov/dynamicimage/assets/science/cds/apod/apod/2026/november/PIA17144EnceladusPandora.png?w=982&h=575&fit=clip",
      credit: "Cassini Imaging Team, SSI, JPL, ESA, NASA",
      license: "Public domain",
    },
  ]);
});

test("the first run reads every page oldest first; later ones only the newest page", async () => {
  const posts = kept();
  const first = fakeNasa();
  await all(pictures(first.fetch, posts, 4));
  const pages = (asked: URL[]) =>
    asked.map((u) => `${u.searchParams.get("order")} ${u.searchParams.get("page")}`);
  expect(pages(first.asked)).toEqual(["asc 1", "asc 2"]);
  expect(posts.done(BACKFILLED)).toBe(true);
  const later = fakeNasa();
  await all(pictures(later.fetch, posts, 4));
  expect(pages(later.asked)).toEqual(["desc 1"]);
});

test("a first run cut short reads everything again next time", async () => {
  const posts = kept();
  const run = pictures(fakeNasa().fetch, posts, 4);
  await run.next();
  await run.return(undefined);
  expect(posts.done(BACKFILLED)).toBe(false);
});

test("a title's words to search alone are its longer, less common ones, longest first, ties in order", () => {
  expect(titleWords("Milky Way over Easter Island")).toEqual(["Easter", "Island", "Milky"]);
});

test("more for a picture is APOD's search for its title, then for each of its words", async () => {
  const { fetch, asked } = fakeNasa();
  const url =
    "https://science.nasa.gov/image-article/apod-2026-november-5-enceladus-in-silhouette/";
  const posts = await all(related(fetch, { url, title: "Enceladus in Silhouette" }));
  expect(posts.map((p) => p.title)).toEqual(["Crescent Enceladus"]);
  expect(asked.map((u) => u.searchParams.get("search"))).toEqual([
    "Enceladus in Silhouette",
    "Silhouette",
    "Enceladus",
  ]);
});

test("a picture is still there while its page is, a still image credited to NASA", async () => {
  const urls = [
    "apod-1999-july-25-the-cygnus-loop",
    "apod-1999-july-26-noctilucent-clouds",
    "apod-2099-january-1-gone",
  ].map((slug) => ({ url: `https://science.nasa.gov/image-article/${slug}/` }));
  expect([...(await stillThere(fakeNasa().fetch, urls))]).toEqual([
    "https://science.nasa.gov/image-article/apod-1999-july-25-the-cygnus-loop/",
  ]);
});
