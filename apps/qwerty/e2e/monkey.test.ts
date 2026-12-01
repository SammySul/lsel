// Random keys against the built app; run `bun run build` first.
import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eachBrowser, serveBuilt, watchPage } from "@sammysul/lsel/testing";
import { api } from "../src/server/api.ts";
import { Media } from "../src/server/media.ts";
import { More } from "../src/server/more.ts";
import { type NewPost, Posts } from "../src/server/posts.ts";

const PIXEL = Uint8Array.fromBase64(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
);
const db = new Database(":memory:", { strict: true });
const posts = new Posts(db);
const media = new Media(
  db,
  mkdtempSync(join(tmpdir(), "q-")),
  new Map([
    [
      "upload.wikimedia.org",
      async () => new Response(PIXEL, { headers: { "Content-Type": "image/png" } }),
    ],
  ]),
);
const mk = (title: string): NewPost => ({
  source: "wikipedia",
  url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
  title,
  text: "One sentence here. Another one there.",
  image: "https://upload.wikimedia.org/p.png",
  credit: "x",
  license: "CC0",
});
for (let i = 0; i < 14; i++) posts.add(mk(`Post ${i}`), 1);
async function* related({ title }: { title: string }) {
  for (const n of [1, 2, 3]) {
    await Bun.sleep(Math.random() * 300);
    yield mk(`${title} > ${n}`);
  }
}
const none = async function* () {};
const more = new More(posts, {
  wikipedia: related,
  commons: none,
  met: none,
  aic: none,
  nasa: none,
  cma: none,
  earth: none,
  inaturalist: none,
});
const url = serveBuilt(join(import.meta.dir, "../dist"), api(posts, media, more));

eachBrowser((browser) => {
  test("400 random keys, related posts arriving at random: never a blank screen, never a console error", async () => {
    const page = await (await browser().newContext()).newPage();
    const watch = watchPage(page);
    await page.goto(url());
    await page.getByRole("heading", { level: 2 }).waitFor();
    const keys = ["j", "j", "k", "Enter", "l", "h", "Escape", "z"];
    let seed = 11;
    for (let i = 0; i < 400; i++) {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      await page.keyboard.press(keys[seed % keys.length] as string);
      if (i % 10 === 0) await page.waitForTimeout(150);
      const ok = await page.evaluate(
        () =>
          document.querySelector("h2") !== null || document.querySelector(".lsel-empty") !== null,
      );
      if (!ok) throw new Error(`blank screen after ${i} keys`);
    }
    expect(await watch.take()).toEqual([]);
  }, 120_000);
});
