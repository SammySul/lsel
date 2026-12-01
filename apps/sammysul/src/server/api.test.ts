import { expect, test } from "bun:test";
import type { Listed } from "../shared/projects.ts";
import { api } from "./api.ts";
import { fakeForgejo, RELEASE_LIST } from "./fakeForgejo.ts";

const HOUR = 60 * 60 * 1000;

function setup(fetch: (url: string) => Promise<Response>, page?: number) {
  let now = 0;
  const routes = api(fetch, () => now, page);
  const get = async () => {
    const url = new URL("http://sammysul.test/api/projects");
    const res = await routes(new Request(url), url);
    if (res === undefined) throw new Error("no answer");
    return ((await res.json()) as Listed[]).map((p) => [p.name, p.released ?? null]);
  };
  return { get, later: (ms: number) => (now += ms) };
}

test("projects come newest release first, each with its latest release's date; lsel, never released, last", async () => {
  const { get } = setup(fakeForgejo().fetch);
  expect(await get()).toEqual([
    ["qwerty", "2026-12-01T11:17:24+01:00"],
    ["grab", "2026-11-29T23:19:03+01:00"],
    ["typ", "2026-11-28T23:19:03+01:00"],
    ["yank-wars", "2026-11-27T23:19:03+01:00"],
    ["lsel-station", "2026-11-26T23:19:03+01:00"],
    ["dajaj", "2026-11-25T23:19:03+01:00"],
    ["lsel", null],
  ]);
});

test("Forgejo is asked page by page, then not again for an hour", async () => {
  // three a page: dajaj is on the third
  const { fetch, asked } = fakeForgejo();
  const { get, later } = setup(fetch, 3);
  await get();
  expect(asked.map((u) => new URL(u).searchParams.get("page"))).toEqual(["1", "2", "3"]);
  later(HOUR - 1);
  await get();
  expect(asked.length).toBe(3);
  later(1);
  await get();
  expect(asked.length).toBe(6);
});

test("with Forgejo down the hand-kept order is listed, and it is asked again five minutes later", async () => {
  let up = false;
  const { fetch } = fakeForgejo(RELEASE_LIST);
  let asked = 0;
  const flaky = async (url: string) => {
    asked++;
    return up ? fetch(url) : new Response("bad gateway", { status: 502 });
  };
  const { get, later } = setup(flaky);
  expect((await get()).map(([name]) => name)).toEqual([
    "typ",
    "yank-wars",
    "lsel-station",
    "dajaj",
    "grab",
    "qwerty",
    "lsel",
  ]);
  await get();
  expect(asked).toBe(1);
  up = true;
  later(5 * 60 * 1000);
  expect((await get())[0]).toEqual(["qwerty", "2026-12-01T11:17:24+01:00"]);
});
