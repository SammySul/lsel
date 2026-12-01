import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { fakeInaturalist } from "./fakeInaturalist.ts";
import { mostFaved, related, stillThere } from "./inaturalist.ts";
import { Posts } from "./posts.ts";

const all = async <T>(xs: AsyncIterable<T>) => {
  const out: T[] = [];
  for await (const x of xs) out.push(x);
  return out;
};
const kept = () => new Posts(new Database(":memory:", { strict: true }));

test("an observation reads as its species' summary under its first openly licensed photo", async () => {
  const [first] = await all(mostFaved(fakeInaturalist().fetch, kept()));
  expect(first).toEqual({
    source: "inaturalist",
    url: "https://www.inaturalist.org/observations/202565126",
    title: "Frosted Phoenix",
    text: "Titanomis is a genus of moth containing the single species Titanomis sisyrota, the Frosted Phoenix, which is only known from New Zealand.",
    image: "https://inaturalist-open-data.s3.amazonaws.com/photos/357771622/large.jpeg",
    credit: "Pav Johnsson",
    license: "CC BY",
  });
});

test("without a common name the title is the species, without a name the credit the login; no open still photo or summary, no post", async () => {
  const posts = await all(mostFaved(fakeInaturalist().fetch, kept()));
  expect(posts.map((p) => [p.title, p.credit, p.license, p.image.split("/")[4]])).toEqual([
    ["Frosted Phoenix", "Pav Johnsson", "CC BY", "357771622"],
    ["Macrocilix maia", "dhfischer", "CC0", "53637930"],
    ["Bassia bassensis", "Luca Davenport-Thomas", "CC BY-SA", "234592351"],
  ]);
});

test("pages are read until a short one, taxa asked about once a run; an observation, kept or not, once ever", async () => {
  const posts = kept();
  const first = fakeInaturalist();
  await all(mostFaved(first.fetch, posts, 2));
  expect(first.asked.map((u) => u.pathname + (u.searchParams.get("page") ?? ""))).toEqual([
    "/v2/observations1",
    "/v2/taxa/398171,321235",
    "/v2/observations2",
    "/v2/taxa/1238899",
    "/v2/observations3",
    "/v2/taxa/9",
  ]);
  const later = fakeInaturalist();
  expect(await all(mostFaved(later.fetch, posts, 2))).toEqual([]);
  expect(later.asked.map((u) => u.pathname)).toEqual([
    "/v2/observations",
    "/v2/observations",
    "/v2/observations",
  ]);
});

test("it asks no deeper than its last page, where iNaturalist's paging ends", async () => {
  const { fetch, asked } = fakeInaturalist();
  await all(mostFaved(fetch, kept(), 1, 3));
  expect(asked.filter((u) => u.pathname === "/v2/observations").length).toBe(3);
});

test("more for an observation is its family's most faved, one per species, not its own", async () => {
  const { fetch } = fakeInaturalist();
  const url = "https://www.inaturalist.org/observations/202565126";
  const posts = await all(related(fetch, { url }));
  expect(posts.map((p) => [p.title, p.url, p.text])).toEqual([
    [
      "Leaf Case Moth",
      "https://www.inaturalist.org/observations/46807752",
      "Hyalarcta huebneri is a moth of the family Psychidae.",
    ],
  ]);
});

test("an observation is still there while it has an openly licensed still photo", async () => {
  const urls = [202565126, 5, 99].map((id) => ({
    url: `https://www.inaturalist.org/observations/${id}`,
  }));
  expect([...(await stillThere(fakeInaturalist().fetch, urls))]).toEqual([
    "https://www.inaturalist.org/observations/202565126",
  ]);
});
