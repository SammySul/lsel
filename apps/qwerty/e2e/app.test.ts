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
import type { Page } from "playwright-core";
import { name as project } from "../package.json";
import { api } from "../src/server/api.ts";
import { Media } from "../src/server/media.ts";
import { More } from "../src/server/more.ts";
import { type NewPost, Posts } from "../src/server/posts.ts";
import { UpstreamError } from "../src/server/upstream.ts";

// a 1×1 PNG, so every post's image really draws
const PIXEL = Uint8Array.fromBase64(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
);
const TITLES = ["Octopus", "Ink", "Woodblock printing", "Hokusai"];
const LAST = "Its last sentence is here.";
const TEXT = `${"This sentence is one of many that make the text too long for three lines. ".repeat(12)}${LAST}`;

const db = new Database(":memory:", { strict: true });
const posts = new Posts(db);
const media = new Media(
  db,
  mkdtempSync(join(tmpdir(), "qwerty-")),
  new Map([
    [
      "upload.wikimedia.org",
      async () => new Response(PIXEL, { headers: { "Content-Type": "image/png" } }),
    ],
  ]),
);
for (const [i, title] of TITLES.entries()) {
  posts.add(
    {
      source: "wikipedia",
      url: `https://en.wikipedia.org/wiki/${title.replaceAll(" ", "_")}`,
      title,
      text: TEXT,
      image: `https://upload.wikimedia.org/${i}.png`,
      credit: "Someone",
      license: "CC BY-SA 4.0",
    },
    1000,
  );
}
const none = async function* () {};
// each post's related ones arrive a moment apart, so the page asks more than once; Hokusai's source fails
async function* related({ title }: { title: string }): AsyncIterable<NewPost> {
  if (title === "Hokusai") throw new UpstreamError("Wikipedia", "unavailable", "HTTP 503");
  for (const n of [1, 2]) {
    await Bun.sleep(400);
    yield {
      source: "wikipedia",
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(`${title} ${n}`)}`,
      title: `${title}: related ${n}`,
      text: TEXT,
      image: "https://upload.wikimedia.org/related.png",
      credit: "Someone",
      license: "CC BY-SA 4.0",
    };
  }
}
const more = new More(posts, {
  wikipedia: related,
  commons: none,
  met: none,
  aic: none,
  nasa: none,
  inaturalist: none,
});
const url = serveBuilt(join(import.meta.dir, "../dist"), api(posts, media, more));

const title = (page: Page) => page.getByRole("heading", { level: 2 }).textContent();

eachBrowser((browser) => {
  test("the first post renders in lsel's look under the strict CSP, fits and holds still", async () => {
    const ctx = await browser().newContext({ timezoneId: "UTC" });
    const page = await ctx.newPage();
    const watch = watchPage(page);
    await page.goto(url());
    expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe(project);
    await page.getByRole("heading", { level: 2 }).waitFor();
    await page.locator("img").evaluate((img: HTMLImageElement) => img.decode());
    expect(await page.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);
    expect(await lselLook(page)).toEqual(LSEL_LOOK);
    expect(await lselLayout(page)).toEqual(LSEL_LAYOUT);
    expect(await watch.take()).toEqual([]);
    await ctx.close();
  });

  test("j goes through every post once to the end, k back; a reload opens on the furthest reached", async () => {
    const ctx = await browser().newContext();
    const page = await ctx.newPage();
    await page.goto(url());
    await page.getByRole("heading", { level: 2 }).waitFor();
    const seen = [await title(page)];
    for (let i = 1; i < TITLES.length; i++) {
      await page.keyboard.press("j");
      seen.push(await title(page));
    }
    expect(seen.toSorted()).toEqual(TITLES.toSorted());
    await page.keyboard.press("j");
    await page.getByText("That's every post. New ones arrive each day.").waitFor();
    await page.keyboard.press("k");
    expect(await title(page)).toBe(seen[3] ?? "");
    await page.keyboard.press("k");
    await page.keyboard.press("k");
    expect(await title(page)).toBe(seen[1] ?? "");
    await page.reload();
    await page.getByText("That's every post. New ones arrive each day.").waitFor();
    await page.keyboard.press("s");
    await page.getByRole("heading", { level: 2 }).waitFor();
    await ctx.close();
  });

  test("a reload mid-way opens on the post the reader got to", async () => {
    const ctx = await browser().newContext();
    const page = await ctx.newPage();
    await page.goto(url());
    await page.getByRole("heading", { level: 2 }).waitFor();
    await page.keyboard.press("j");
    await page.keyboard.press("j");
    const third = await title(page);
    await page.reload();
    await page.getByRole("heading", { level: 2 }).waitFor();
    expect(await title(page)).toBe(third);
    await ctx.close();
  });

  test("the text is cut at a sentence end; Enter shows the rest, Esc the start again", async () => {
    const ctx = await browser().newContext();
    const page = await ctx.newPage();
    await page.goto(url());
    const text = page.locator(".text");
    await text.waitFor();
    expect(await text.textContent()).toMatch(/^This sentence .*three lines\.$/);
    expect(await text.textContent()).not.toContain(LAST);
    await page.keyboard.press("Enter");
    expect(await text.textContent()).toBe(TEXT);
    await page.keyboard.press("Escape");
    expect(await text.textContent()).not.toContain(LAST);
    await ctx.close();
  });

  test("a swipe up on the image shows the next post, a swipe down the one before", async () => {
    const ctx = await browser().newContext();
    const page = await ctx.newPage();
    await page.goto(url());
    await page.getByRole("heading", { level: 2 }).waitFor();
    const first = await title(page);
    const box = await page.locator(".image").boundingBox();
    if (box === null) throw new Error("no image");
    const swipe = async (dy: number) => {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + dy, { steps: 5 });
      await page.mouse.up();
    };
    await swipe(-120);
    expect(await title(page)).not.toBe(first);
    await swipe(120);
    expect(await title(page)).toBe(first);
    await ctx.close();
  });

  test("c copies the post's link and says so in place", async () => {
    const ctx = await browser().newContext();
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
    const page = await ctx.newPage();
    await page.goto(url());
    await page.getByRole("heading", { level: 2 }).waitFor();
    const shown = await title(page);
    await page.keyboard.press("c");
    await page.getByRole("button", { name: "Copied" }).waitFor();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      `https://en.wikipedia.org/wiki/${(shown ?? "").replaceAll(" ", "_")}`,
    );
    await ctx.close();
  });

  test("on a phone, four thumb-sized buttons move, expand, zoom and step back, and the page still fits", async () => {
    const ctx = await browser().newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    const watch = watchPage(page);
    await page.goto(url());
    await page.getByRole("heading", { level: 2 }).waitFor();
    const bar = page.getByRole("navigation", { name: "Post controls" });
    expect(await bar.getByRole("button").allTextContents()).toEqual([
      "↑ Prev",
      "← Back",
      "Related",
      "Next ↓",
    ]);
    const heights = await bar
      .getByRole("button")
      .evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
    expect(heights.every((h) => h >= 48)).toBe(true);
    expect(await lselLayout(page)).toEqual(LSEL_LAYOUT);
    // on the first post there is nothing before it and nothing to back out of
    expect(await bar.getByRole("button", { name: "↑ Prev" }).isDisabled()).toBe(true);
    expect(await bar.getByRole("button", { name: "← Back" }).isDisabled()).toBe(true);
    // Hokusai's source fails; the rest dig
    while ((await title(page)) === "Hokusai")
      await bar.getByRole("button", { name: "Next ↓" }).tap();
    const first = await title(page);
    await bar.getByRole("button", { name: "Next ↓" }).tap();
    expect(await title(page)).not.toBe(first);
    await bar.getByRole("button", { name: "↑ Prev" }).tap();
    expect(await title(page)).toBe(first);
    // the whole text, by a tap on it; Back closes it again
    await page.locator(".text").tap();
    expect(await page.locator(".text").textContent()).toBe(TEXT);
    await bar.getByRole("button", { name: "← Back" }).tap();
    expect(await page.locator(".text").textContent()).not.toContain(LAST);
    // Related opens the strip; a tapped card opens over the feed; Back closes it, then nothing is left to close
    await bar.getByRole("button", { name: "Related" }).tap();
    const card = page
      .getByRole("region", { name: `Related to ${first}` })
      .getByRole("button", { name: `${first}: related 1` });
    await card.tap();
    expect(await title(page)).toBe(`${first}: related 1`);
    await bar.getByRole("button", { name: "← Back" }).tap();
    expect(await title(page)).toBe(first);
    expect(await bar.getByRole("button", { name: "← Back" }).isDisabled()).toBe(true);
    expect(await watch.take()).toEqual([]);
    await ctx.close();
  });

  test("on a phone, a tap on the words expands them, a tap on the picture zooms it full screen, a swipe on the words moves on", async () => {
    const ctx = await browser().newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    await page.goto(url());
    await page.getByRole("heading", { level: 2 }).waitFor();
    const first = await title(page);
    await page.locator(".text").tap();
    expect(await page.locator(".text").textContent()).toBe(TEXT);
    await page.locator(".image").tap();
    // it tears in as it opens; measured once settled
    await page
      .locator(".image.zoomed")
      .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const zoomed = await page.locator(".image.zoomed").boundingBox();
    expect(zoomed).toEqual({ x: 0, y: 0, width: 390, height: 844 });
    await page.getByRole("button", { name: "Close" }).tap();
    expect(await page.locator(".image.zoomed").count()).toBe(0);
    // a swipe up on the (collapsed) words is the next post
    await page.keyboard.press("Escape");
    const box = await page.locator(".text").boundingBox();
    if (box === null) throw new Error("no text");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 120, { steps: 5 });
    await page.mouse.up();
    expect(await title(page)).not.toBe(first);
    await ctx.close();
  });

  // last: digging adds the related posts to the store the other tests deal from
  test("l opens a strip of related posts; Enter opens one over the feed, j walks its siblings, h closes back to the very same place", async () => {
    const ctx = await browser().newContext();
    const page = await ctx.newPage();
    await page.goto(url());
    await page.getByRole("heading", { level: 2 }).waitFor();
    while ((await title(page)) === "Hokusai") await page.keyboard.press("j");
    const first = (await title(page)) ?? "";
    await page.keyboard.press("j");
    const after = await title(page);
    await page.keyboard.press("k");
    await page.keyboard.press("l");
    const sheet = page.getByRole("region", { name: `Related to ${first}` });
    const cards = sheet.getByRole("listitem");
    // the related posts arrive a moment apart, and fill the strip as they do
    await cards.nth(1).waitFor();
    const picked = () => sheet.locator('[aria-current="true"] .title').textContent();
    expect(await sheet.locator(".title").allTextContents()).toEqual([
      `${first}: related 1`,
      `${first}: related 2`,
    ]);
    expect(await picked()).toBe(`${first}: related 1`);
    // j moves through the strip, Enter opens what is picked
    await page.keyboard.press("j");
    expect(await picked()).toBe(`${first}: related 2`);
    await page.keyboard.press("Enter");
    expect(await title(page)).toBe(`${first}: related 2`);
    expect(await sheet.count()).toBe(0);
    expect(await page.locator(".band").textContent()).toMatch(
      new RegExp(`^← ${first} h\\s*related 2 of 2$`),
    );
    // over the feed, j and k walk the siblings
    await page.keyboard.press("k");
    expect(await title(page)).toBe(`${first}: related 1`);
    // related of related: another strip, another layer, closed one at a time
    await page.keyboard.press("l");
    await page
      .getByRole("region", { name: `Related to ${first}: related 1` })
      .getByRole("listitem")
      .first()
      .waitFor();
    await page.keyboard.press("Enter");
    expect(await title(page)).toBe(`${first}: related 1: related 1`);
    await page.keyboard.press("h");
    expect(await title(page)).toBe(`${first}: related 1`);
    await page.keyboard.press("Escape");
    expect(await title(page)).toBe(first);
    expect(await page.locator(".band").textContent()).toBe("");
    // the feed never changed: j is the post that was next before
    await page.keyboard.press("j");
    expect(await title(page)).toBe(after);
    await ctx.close();
  });

  test("closing the strip while related posts are still arriving leaves the feed as it was", async () => {
    const ctx = await browser().newContext();
    const page = await ctx.newPage();
    await page.goto(url());
    await page.getByRole("heading", { level: 2 }).waitFor();
    while ((await title(page)) === "Hokusai") await page.keyboard.press("j");
    const first = (await title(page)) ?? "";
    await page.keyboard.press("j");
    const after = await title(page);
    await page.keyboard.press("k");
    await page.keyboard.press("l");
    await page.keyboard.press("h");
    await page.waitForTimeout(1000);
    expect(await title(page)).toBe(first);
    await page.keyboard.press("j");
    expect(await title(page)).toBe(after);
    await ctx.close();
  });

  test("a source that fails says so, and r asks it again", async () => {
    const ctx = await browser().newContext();
    const page = await ctx.newPage();
    await page.goto(url());
    await page.getByRole("heading", { level: 2 }).waitFor();
    while ((await title(page)) !== "Hokusai") await page.keyboard.press("j");
    let asked = 0;
    page.on("request", (r) => {
      if (r.url().includes("/api/more")) asked++;
    });
    await page.keyboard.press("l");
    const alert = page.locator(".sheet .lsel-status [role=alert]");
    await alert.waitFor();
    expect(await alert.textContent()).toBe("Wikipedia did not answer: HTTP 503. r retries.");
    expect(await title(page)).toBe("Hokusai");
    const once = asked;
    await page.keyboard.press("r");
    await page.waitForFunction(
      () => document.querySelector(".sheet .lsel-status [role=alert]") !== null,
    );
    expect(asked).toBeGreaterThan(once);
    await ctx.close();
  });
});
