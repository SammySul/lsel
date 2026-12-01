// Run `bun run build` first.
import { expect, test } from "bun:test";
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
import { api } from "../src/server/api.ts";
import { fakeForgejo } from "../src/server/fakeForgejo.ts";

const url = serveBuilt(join(import.meta.dir, "../dist"), api(fakeForgejo().fetch));

eachBrowser((browser) => {
  test("lists every project newest release first, with its link and date, in lsel's look, with a quiet console", async () => {
    const page = await browser().newPage();
    const watch = watchPage(page);
    await page.goto(url());
    const links = page.locator('ul[aria-label="Projects"] a');
    await links.first().waitFor();
    expect(await links.allTextContents()).toEqual([
      "qwerty",
      "grab",
      "typ",
      "yank-wars",
      "lsel-station",
      "dajaj",
      "lsel",
    ]);
    expect(await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")))).toEqual([
      "https://qwerty.sammysul.com",
      "https://grab.sammysul.com",
      "https://typ.sammysul.com",
      "https://yankwars.app",
      "https://lsel-station.sammysul.com",
      "https://dajaj.sammysul.com",
      "https://git.sammysul.com/SammySul/lsel",
    ]);
    expect(await page.locator(".released").allTextContents()).toEqual([
      "Dec 1",
      "Nov 29",
      "Nov 28",
      "Nov 27",
      "Nov 26",
      "Nov 25",
    ]);
    expect(await lselLook(page)).toEqual(LSEL_LOOK);
    expect(await lselLayout(page)).toEqual(LSEL_LAYOUT);
    expect(await watch.take()).toEqual([]);
    await page.close();
  });

  test("on a phone every project is two lines, its description cut to one, and the list fills the window", async () => {
    const page = await browser().newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(url());
    const rows = page.locator('ul[aria-label="Projects"] li');
    await rows.first().waitFor();
    // a name and a description, 21 each, with the row's padding and border: 59, fillers too;
    // 8 of them, under a header whose Keys button sits on its own row beside the prompt's room
    expect(
      await rows.evaluateAll((all) =>
        all.map((li) => Math.round(li.getBoundingClientRect().height)),
      ),
    ).toEqual(Array(8).fill(59));
    expect(await page.locator(".what").first().getAttribute("title")).toBe(
      "An endless feed of interesting things from open sources, no algorithm",
    );
    await page.close();
  });

  test("j selects the next project and Enter opens it", async () => {
    const page = await browser().newPage();
    await page.route("https://grab.sammysul.com/**", (route) =>
      route.fulfill({ contentType: "text/plain", body: "grab" }),
    );
    await page.goto(url());
    await page.locator('ul[aria-label="Projects"]').waitFor();
    await page.keyboard.press("j");
    expect(
      await page.locator('ul[aria-label="Projects"] li[aria-current="true"] a').textContent(),
    ).toBe("grab");
    await page.keyboard.press("Enter");
    await page.waitForURL("https://grab.sammysul.com/");
    await page.close();
  });
});
