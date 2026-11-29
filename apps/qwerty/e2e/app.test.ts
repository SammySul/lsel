// Run `bun run build` first.
import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  eachBrowser,
  LSEL_LAYOUT,
  LSEL_LOOK,
  lselLayout,
  lselLook,
  serveBuilt,
  watchPage,
} from "@sammysul/lsel/testing";
import { name as project } from "../package.json";
import { api } from "../src/server/api.ts";
import { fakeWikipedia } from "../src/server/fakeWikipedia.ts";
import { Media } from "../src/server/media.ts";
import { Posts } from "../src/server/posts.ts";

const db = new Database(":memory:", { strict: true });
const posts = new Posts(db);
const media = new Media(db, mkdtempSync(join(tmpdir(), "qwerty-")), fakeWikipedia().fetch);
posts.add(
  {
    source: "nasa",
    url: "https://apod.nasa.gov/apod/ap261128.html",
    title: "Dark molecular cloud",
    text: "Where did all the stars go?",
    image: "https://apod.nasa.gov/apod/image/2611/cloud.jpg",
    credit: "NASA",
    license: "Public domain",
  },
  1000,
);
const url = serveBuilt(join(import.meta.dir, "../dist"), api(posts, media));

eachBrowser((browser) => {
  test("the page renders in lsel's look under the strict CSP, with a quiet console", async () => {
    const ctx = await browser().newContext({ timezoneId: "UTC" });
    const page = await ctx.newPage();
    const watch = watchPage(page);
    await page.goto(url());
    expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe(project);
    await page.getByText("Dark molecular cloud").waitFor();
    expect(await lselLook(page)).toEqual(LSEL_LOOK);
    expect(await lselLayout(page)).toEqual(LSEL_LAYOUT);
    expect(await watch.take()).toEqual([]);
    await ctx.close();
  });
});
