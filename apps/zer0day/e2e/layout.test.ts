// The game screen holds still and fits, from the first e-waste to a late game with every department open: `bun run build` first.

import { expect, test } from "bun:test";
import { join } from "node:path";
import {
  eachBrowser,
  LSEL_LAYOUT,
  lselLayout,
  serveBuilt,
  watchPage,
} from "@sammysul/lsel/testing";
import type { Page } from "playwright-core";
import { ITEM_IDS } from "../src/content/items.ts";
import { toDocument } from "../src/save/document.ts";
import { openSaves } from "../src/server/saves.ts";
import { syncRoutes } from "../src/server/sync.ts";
import type { NodeId } from "../src/sim/map.ts";
import { newGame } from "../src/sim/state.ts";

const TIMEOUT = 30_000;
const address = serveBuilt(join(import.meta.dir, "../dist"), syncRoutes(openSaves(":memory:")));
const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1280, height: 800 };

/** A saved late game on seed 7: every department open at level 99, four crew, and 24,000 of everything. */
function lateGame(): string {
  const state = newGame(7);
  state.rooms = {
    closet: 5,
    "freight-elevator": 1,
    cleanroom: 1,
    bunks: 3,
    workbench: 1,
    growroom: 1,
    antenna: 1,
    desk: 1,
    "faraday-cage": 1,
    "dead-drop": 1,
    lockers: 5,
    uplink: 1,
    "rack-room": 1,
  };
  state.unlocks = ["badge-cloner"];
  state.crew = ["ana-petrov", "ines-duarte", "tomas-greer", "carla-voss"];
  state.items = Object.fromEntries(ITEM_IDS.map((id) => [id, id === "coin" ? 999_999 : 24_000]));
  state.xp = {
    scavenging: 9_000_000,
    breakins: 9_000_000,
    lifting: 9_000_000,
    hydroponics: 9_000_000,
    cleaning: 9_000_000,
    hardware: 9_000_000,
    buildout: 9_000_000,
    recon: 9_000_000,
    dev: 9_000_000,
    fencing: 9_000_000,
  };
  // a full botnet at home, every ops level at 99, and the block traced for its targets
  state.revealed = [0, 1, 2, 3, 4] as NodeId[];
  state.ops = {
    flood: 9_000_000,
    exploit: 9_000_000,
    lure: 9_000_000,
    defense: 9_000_000,
    command: 9_000_000,
  };
  state.vaults = ["pawn-shop", "tollbooth"];
  state.botnets = [
    {
      bots: Array.from({ length: 6 }, () => ({
        rig: "board" as const,
        payloads: [{ id: "brokers-ledger" as const, cooldownMs: 0 }],
        defenses: ["toll-tag" as const],
        uptime: 180,
        firewall: 90,
        patchMs: 0,
      })),
      op: null,
    },
  ];
  return JSON.stringify(toDocument(state, 0));
}

/** Opens the game with its clock stopped, from `save` if given; returns what the console said. */
async function open(page: Page, save?: string): Promise<() => Promise<string[]>> {
  const watch = watchPage(page);
  if (save !== undefined) {
    await page.addInitScript((s) => localStorage.setItem("zer0day.save", s), save);
  }
  await page.clock.install({ time: 0 });
  await page.goto(address());
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.clock.pauseAt(60_000);
  return () => watch.take();
}

async function texts(page: Page, selector: string): Promise<string[]> {
  return (await page.locator(selector).allTextContents()).map((t) => t.replace(/\s+/g, " ").trim());
}

/** Where the top bar's buttons and counts and the game's frame sit, in whole pixels. */
const placed = (page: Page) =>
  page.locator("main header button, .stock li, .game").evaluateAll((all) =>
    all.map((e) => {
      const r = e.getBoundingClientRect();
      return [r.x, r.y, r.width, r.height].map(Math.round);
    }),
  );

/** The game's frame and the department panel: top and height. */
const frames = (page: Page) =>
  page
    .locator(".game, .middle")
    .evaluateAll((all) =>
      all.map((e) =>
        [e.getBoundingClientRect().y, e.getBoundingClientRect().height].map(Math.round),
      ),
    );

const MINING_STOCK = [
  "Coin 0",
  "E-waste 0",
  "Runoff 0",
  "Meals 0",
  "Cable ends 0",
  "Dead disks 0",
  "Server scrap 0",
  "Shielded scrap 0",
  "Tape reels 0",
  "Bot shells 0",
];

eachBrowser((browser) => {
  test(
    "the top bar shows the view's counts at 0 from the start, so the first e-waste moves nothing",
    async () => {
      const page = await browser().newPage({ viewport: LAPTOP });
      const problems = await open(page);
      expect(await texts(page, ".stock li")).toEqual(MINING_STOCK);
      const before = await placed(page);
      expect(before.length).toBe(15);

      await page.keyboard.press("Enter");
      await page.clock.fastForward(3000);
      expect(await texts(page, ".stock li")).toEqual([
        "Coin 0",
        "E-waste 1",
        "Runoff 0",
        "Meals 0",
        "Cable ends 0",
        "Dead disks 0",
        "Server scrap 0",
        "Shielded scrap 0",
        "Tape reels 0",
        "Bot shells 0",
      ]);
      expect(await placed(page)).toEqual(before);
      expect([await lselLayout(page), await problems()]).toEqual([LSEL_LAYOUT, []]);
    },
    TIMEOUT,
  );

  test(
    "moving down the jobs scrolls the panel with them, and back on the first job its department's heading shows again",
    async () => {
      const page = await browser().newPage({ viewport: { width: 1280, height: 720 } });
      const problems = await open(page);
      const scrolled = () => page.locator(".middle").evaluate((el) => el.scrollTop);
      for (let i = 0; i < 4; i++) await page.keyboard.press("j");
      const down = await scrolled();
      for (let i = 0; i < 4; i++) await page.keyboard.press("k");
      expect([down > 0, await scrolled(), await problems()]).toEqual([true, 0, []]);
    },
    TIMEOUT,
  );

  test(
    "on a phone one select picks the department, and the panel keeps its height however many are open",
    async () => {
      const early = await browser().newPage({ viewport: PHONE });
      const earlyProblems = await open(early);
      const pick = (page: Page) => page.getByRole("combobox", { name: "Department" });
      expect([
        await texts(early, "nav option"),
        await early.locator("nav button").first().isVisible(),
      ]).toEqual([
        [
          "Scavenging · Lv 1",
          "Cleaning · Lv 1",
          "Build-out · Lv 1",
          "Map · 1 yours",
          "Log · 1% complete",
        ],
        false,
      ]);
      const panel = await frames(early);

      await pick(early).selectOption("cleaning");
      expect([new URL(early.url()).hash, await texts(early, "section > header")]).toEqual([
        "#/cleaning",
        ["Cleaning Lv 1"],
      ]);

      const late = await browser().newPage({ viewport: PHONE });
      const lateProblems = await open(late, lateGame());
      expect(await texts(late, "nav option")).toEqual([
        "Scavenging · Lv 99",
        "Break-ins · Lv 99",
        "Lifting · Lv 99",
        "Hydroponics · Lv 99",
        "Cleaning · Lv 99",
        "Hardware · Lv 99",
        "Build-out · Lv 99",
        "Recon · Lv 99",
        "Dev · Lv 99",
        "Fencing · Lv 99",
        "Map · 1 yours",
        "Botnets · Command 99",
        "Log · 6% complete",
      ]);
      expect(await frames(late)).toEqual(panel);
      await pick(late).selectOption("map");
      expect([
        new URL(late.url()).hash,
        await texts(late, "section > header"),
        await frames(late),
        await lselLayout(late),
      ]).toEqual(["#/map", ["Map 5 of 36 traced"], panel, LSEL_LAYOUT]);
      await pick(late).selectOption("botnets");
      expect([
        new URL(late.url()).hash,
        await texts(late, "section > header"),
        await frames(late),
        await lselLayout(late),
      ]).toEqual(["#/botnets", ["Botnets Command 99"], panel, LSEL_LAYOUT]);
      expect([await earlyProblems(), await lateProblems()]).toEqual([[], []]);
    },
    TIMEOUT,
  );

  test(
    "late in the game every view fits at 1280×800 and the game keeps its place between them",
    async () => {
      const page = await browser().newPage({ viewport: LAPTOP });
      const problems = await open(page, lateGame());
      const game = await frames(page);
      // the rail's last button
      const lastButton = page.locator("nav button", { hasText: "Botnets" });
      const inside = () =>
        lastButton.evaluate((b) => {
          const nav = b.closest("nav")?.getBoundingClientRect();
          return nav !== undefined && b.getBoundingClientRect().bottom <= nav.bottom;
        });
      expect([await texts(page, ".stock li"), await inside(), await lselLayout(page)]).toEqual([
        [
          "Coin 999,999",
          "E-waste 24,000",
          "Runoff 24,000",
          "Meals 24,000",
          "Cable ends 24,000",
          "Dead disks 24,000",
          "Server scrap 24,000",
          "Shielded scrap 24,000",
          "Tape reels 24,000",
          "Bot shells 24,000",
        ],
        true,
        LSEL_LAYOUT,
      ]);
      for (const key of ["2", "3", "4", "5", "6", "7", "8", "9", "0"]) {
        await page.keyboard.press(key);
        expect([key, await frames(page)]).toEqual([key, game]);
      }

      await page.keyboard.press("m");
      expect([await texts(page, ".stock li"), await frames(page), await lselLayout(page)]).toEqual([
        [
          "Coin 999,999",
          "Implants 24,000",
          "Stash kits 24,000",
          "Relay kits 24,000",
          "Tripwire kits 24,000",
        ],
        game,
        LSEL_LAYOUT,
      ]);
      await page.keyboard.press("n");
      expect([await texts(page, ".stock li"), await frames(page), await lselLayout(page)]).toEqual([
        [
          "Coin 999,999",
          "Burners 24,000",
          "Boards 24,000",
          "Laptops 24,000",
          "Towers 24,000",
          "Racks 24,000",
          "Clusters 24,000",
          "Mainframes 24,000",
          "Patches 24,000",
        ],
        game,
        LSEL_LAYOUT,
      ]);
      await page.keyboard.press("o");
      expect([await frames(page), await lselLayout(page)]).toEqual([game, LSEL_LAYOUT]);
      await page.keyboard.press("o");
      await page.keyboard.press("h");
      expect([await frames(page), await lselLayout(page)]).toEqual([game, LSEL_LAYOUT]);
      await page.keyboard.press("1");
      expect([await frames(page), await inside(), await problems()]).toEqual([game, true, []]);
    },
    TIMEOUT,
  );
});
