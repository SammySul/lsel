// The built game in real browsers on the real server: `bun run build` first; BROWSERS=chromium,firefox,webkit picks.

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
import type { Page } from "playwright-core";
import { toDocument } from "../src/save/document.ts";
import { openSaves } from "../src/server/saves.ts";
import { syncRoutes } from "../src/server/sync.ts";
import type { NodeId } from "../src/sim/map.ts";
import { newGame } from "../src/sim/state.ts";

const TIMEOUT = 30_000;
const address = serveBuilt(join(import.meta.dir, "../dist"), syncRoutes(openSaves(":memory:")));

type AudioSpy = { contexts: AudioContext[]; shots: number[]; calls: string[] };

/** Records the game's audio calls: a context with no audio device (the CI runner) stays suspended, so tests assert those. */
function spyOnAudio(): void {
  const spy: AudioSpy = { contexts: [], shots: [], calls: [] };
  Object.assign(window, { audioSpy: spy });
  const Real = window.AudioContext;
  window.AudioContext = class extends Real {
    constructor(options?: AudioContextOptions) {
      super(options);
      spy.contexts.push(this);
    }
  };
  for (const method of ["resume", "suspend"] as const) {
    const real = AudioContext.prototype[method];
    AudioContext.prototype[method] = function () {
      spy.calls.push(method);
      return real.call(this);
    };
  }
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (!this.loop) spy.shots.push(Math.round((this.buffer?.duration ?? 0) * 1000));
    start.apply(this, args);
  };
}

/** What the page has done with audio so far. */
function audio(page: Page) {
  return page.evaluate(() => {
    const { contexts, shots, calls } = (window as unknown as { audioSpy: AudioSpy }).audioSpy;
    return { contexts: contexts.length, shots, calls: [...calls] };
  });
}

/** The page's name, once start() has mounted the game. */
const mounted = (page: Page) => page.getByRole("heading", { level: 1 }).waitFor();

/** Opens the game with its clock stopped, so a test moves time by exact amounts. `query` can fix the seed. */
async function open(page: Page, query = ""): Promise<() => Promise<string[]>> {
  const watch = watchPage(page);
  await page.addInitScript(spyOnAudio);
  await page.clock.install({ time: 0 });
  await page.goto(address() + query);
  await mounted(page);
  await page.evaluate(() => document.fonts.ready);
  await page.clock.pauseAt(60_000);
  return () => watch.take();
}

/** The scene's lines of text, once it has measured its box and drawn. */
async function scene(page: Page): Promise<string[]> {
  // the scene sizes its screen from a ResizeObserver, which may land after the first frames; polled from here, as the page's clock is stopped
  for (let i = 0; i < 50; i++) {
    const lines = await page
      .locator(".scene pre > div")
      .evaluateAll((rows) => rows.map((row) => row.textContent ?? ""));
    if (lines.some((line) => line.trim() !== "")) return lines;
    await Bun.sleep(50);
  }
  throw new Error("the scene drew nothing");
}

/** The texts of these places on the page, with whitespace collapsed. */
async function texts(page: Page, ...selectors: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const selector of selectors) {
    for (const text of await page.locator(selector).allTextContents()) {
      out.push(text.replace(/\s+/g, " ").trim());
    }
  }
  return out;
}

const seconds = (page: Page, s: number) => page.clock.fastForward(s * 1000);

/** A saved game, at the stopped clock's start, with these coin and what Build-out needs to build Lockers I. */
function holdReady(coin: number): string {
  const state = newGame(7);
  state.items = { coin, chips: 15, water: 10 };
  state.xp = { buildout: 816 };
  return JSON.stringify(toDocument(state, 0));
}

/** A saved game with a Workbench and an Antenna, Build-out at the Implant's level 18, and the parts and chips for an implant, a Dead drop and a sale. */
function traceReady(): string {
  const state = newGame(7);
  state.rooms = { ...state.rooms, workbench: 1, antenna: 1 };
  state.items = { parts: 40, chips: 70 };
  state.xp = { buildout: 2434, recon: 60 };
  return JSON.stringify(toDocument(state, 0));
}

/** A saved game with an Uplink, an empty botnet at home, the block traced, and a board, a spam run and 3 burners in the lockers. */
function botnetReady(): string {
  const state = newGame(7);
  state.rooms = { ...state.rooms, uplink: 1, "rack-room": 1 };
  state.revealed = [0, 1, 2, 3, 4] as NodeId[];
  state.items = { board: 1, "spam-run": 1, burner: 3 };
  state.botnets = [{ bots: [], op: null }];
  return JSON.stringify(toDocument(state, 0));
}

/** A saved game with Uplink III's two botnets at home: a fitted board in the first, a fitted tower in the second. */
function twoBotnets(): string {
  const state = newGame(7);
  state.rooms = { ...state.rooms, closet: 3, uplink: 3, "rack-room": 1 };
  state.revealed = [0, 1, 2, 3, 4] as NodeId[];
  state.items = { burner: 3 };
  state.botnets = [
    {
      bots: [
        {
          rig: "board",
          payloads: [{ id: "spam-run", cooldownMs: 0 }],
          defenses: [],
          uptime: 180,
          firewall: 60,
          patchMs: 0,
        },
      ],
      op: null,
    },
    {
      bots: [
        {
          rig: "tower",
          payloads: [
            { id: "spam-run", cooldownMs: 0 },
            { id: "fuzzer", cooldownMs: 0 },
          ],
          defenses: ["proxy-chain", "lockdown"],
          uptime: 300,
          firewall: 90,
          patchMs: 0,
        },
      ],
      op: null,
    },
  ];
  return JSON.stringify(toDocument(state, 0));
}

/** A saved game that has traced the Commons' Grid 3 and is Trusted there, with an event in the inbox. */
function factionsReady(): string {
  const state = newGame(7);
  state.revealed = [0, 2, 7] as NodeId[];
  state.standing = { commons: 30 };
  state.items = { coin: 500, meal: 60 };
  state.inbox = ["short-harvest"];
  state.seen = ["short-harvest"];
  return JSON.stringify(toDocument(state, 0));
}

/** Where each top bar button and count sits. */
const topBar = (page: Page) =>
  page
    .locator("main header button, .stock li")
    .evaluateAll((all) =>
      all.map((e) => [e.getBoundingClientRect().x, e.getBoundingClientRect().y]),
    );

eachBrowser((browser) => {
  test(
    "the page is in lsel's look under the strict CSP, with a quiet console",
    async () => {
      const page = await browser().newPage();
      const problems = await open(page);
      expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe("zer0day");
      expect(await lselLook(page)).toEqual(LSEL_LOOK);
      expect(await lselLayout(page)).toEqual(LSEL_LAYOUT);
      expect(await problems()).toEqual([]);
    },
    TIMEOUT,
  );

  test(
    "Enter puts Ana on the e-waste dump: an e-waste every 3 s, level 2 after 12, and x stops her",
    async () => {
      const page = await browser().newPage();
      const problems = await open(page);
      const read = () =>
        texts(page, ".stock li >> nth=1", "section > header", ".facts span >> nth=0", ".crew");
      const idle = "Ana Petrov everything +3% › idle";
      const scavenging = "Ana Petrov everything +3% › Scavenging";
      expect(await texts(page, "nav button")).toEqual([
        "1 Scavenging 1",
        "5 Cleaning 1",
        "7 Build-out 1",
        "m Map 1",
        "l Log 1%",
      ]);
      expect(await read()).toEqual(["E-waste 0", "Scavenging Lv 1", "xp 0 / 60", idle]);

      await page.keyboard.press("Enter");
      await page.clock.fastForward(2800);
      expect(await read()).toEqual(["E-waste 0", "Scavenging Lv 1", "xp 0 / 60", scavenging]);
      await page.clock.fastForward(200);
      expect(await read()).toEqual(["E-waste 1", "Scavenging Lv 1", "xp 5 / 60", scavenging]);
      await page.clock.fastForward(33_000);
      expect(await read()).toEqual(["E-waste 12", "Scavenging Lv 2", "xp 60 / 126", scavenging]);

      await page.keyboard.press("x");
      await page.clock.fastForward(6000);
      expect(await read()).toEqual(["E-waste 12", "Scavenging Lv 2", "xp 60 / 126", idle]);
      expect(await problems()).toEqual([]);
    },
    TIMEOUT,
  );

  test(
    "the top bar holds still on a phone while a count grows from 0 to 500 and the lockers fills",
    async () => {
      const page = await browser().newPage({ viewport: { width: 390, height: 844 } });
      const problems = await open(page);
      const first = await topBar(page);
      expect(first.length).toBe(14);
      await page.keyboard.press("Enter");
      await seconds(page, 3);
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
      expect(await topBar(page)).toEqual(first);

      await seconds(page, 33);
      expect(await texts(page, ".stock li")).toEqual([
        "Coin 0",
        "E-waste 12",
        "Runoff 0",
        "Meals 0",
        "Cable ends 0",
        "Dead disks 0",
        "Server scrap 0",
        "Shielded scrap 0",
        "Tape reels 0",
        "Bot shells 0",
      ]);
      expect(await topBar(page)).toEqual(first);
      // a gap this long is caught up on behind a progress bar, with no timer to wait on
      await seconds(page, 2 * 60 * 60);
      await page.locator(".stock li", { hasText: "full" }).waitFor();
      expect(await texts(page, ".stock li")).toEqual([
        "Coin 0",
        "E-waste 500 full",
        "Runoff 0",
        "Meals 0",
        "Cable ends 0",
        "Dead disks 0",
        "Server scrap 0",
        "Shielded scrap 0",
        "Tape reels 0",
        "Bot shells 0",
      ]);
      expect(await topBar(page)).toEqual(first);
      expect(await problems()).toEqual([]);
    },
    TIMEOUT,
  );

  test(
    "the top bar holds still on a phone as Lockers I is built, and sits the same with 999,999 coin",
    async () => {
      const opened = async (coin: number) => {
        const page = await browser().newPage({ viewport: { width: 390, height: 844 } });
        await page.addInitScript(
          (save) => localStorage.setItem("zer0day.save", save),
          holdReady(coin),
        );
        const problems = await open(page, "#/buildout");
        return { page, problems };
      };
      const { page, problems } = await opened(5);
      const lockers = page.locator("section li", {
        has: page.locator(".line >> nth=0", { hasText: /^Lockers I(?!I)/ }),
      });
      const rest = [
        "Burners 0",
        "Parts 0",
        "Meals 0",
        "Implants 0",
        "Stash kits 0",
        "Relay kits 0",
        "Tripwire kits 0",
        "Fiber 0",
        "Drives 0",
        "Boards 0",
        "Circuits 0",
        "Laptops 0",
        "Server boards 0",
        "Coolant 0",
        "Controllers 0",
        "Towers 0",
        "Shielding 0",
        "Filters 0",
        "Power supplies 0",
        "Racks 0",
        "Tape 0",
        "Clean terminals 0",
        "Processors 0",
        "Clusters 0",
        "Core arrays 0",
        "Mainframes 0",
      ];
      expect(await texts(page, ".stock li")).toEqual(["Coin 5", "Chips 15", "Water 10", ...rest]);
      const first = await topBar(page);
      expect(first.length).toBe(33);

      await lockers.getByRole("button", { name: /Assign/ }).click();
      await seconds(page, 10 * 60);
      await page.getByRole("progressbar").waitFor({ state: "detached" });
      expect([await lockers.count(), await texts(page, ".stock li", ".crew")]).toEqual([
        0,
        ["Coin 5", "Chips 0", "Water 0", ...rest, "Ana Petrov everything +3% › idle"],
      ]);
      expect(await topBar(page)).toEqual(first);

      const { page: rich, problems: richProblems } = await opened(999_999);
      expect(await texts(rich, ".stock li")).toEqual([
        "Coin 999,999",
        "Chips 15",
        "Water 10",
        ...rest,
      ]);
      expect([await topBar(rich), await problems(), await richProblems()]).toEqual([first, [], []]);
    },
    TIMEOUT,
  );

  test(
    "e-waste is cleaned until it runs out, Bunks are built from chips and water, and Ines joins",
    async () => {
      const page = await browser().newPage({ viewport: { width: 1280, height: 800 } });
      const problems = await open(page);
      const key = (k: string) => page.keyboard.press(k);
      const selected = async () => (await texts(page, "li[aria-current=true]"))[0] ?? "";

      // enough e-waste and runoff for 25 chips and 15 water
      await key("Enter");
      await seconds(page, 160);
      await key("x");
      await key("j");
      await key("Enter");
      await seconds(page, 100);
      await key("x");

      // cleaning stops by itself when the e-waste is gone, and says what it waits for
      await key("5");
      await key("Enter");
      await seconds(page, 120);
      expect(await selected()).toMatch(
        /^Chips 4\.0 s 2 e-waste → 1 chip .*Ana Petrov, waiting for [12] e-waste Stop x/,
      );
      await key("x");
      await key("j");
      await key("Enter");
      await seconds(page, 75);
      expect(await selected()).toMatch(/Ana Petrov, waiting for [12] runoff Stop x/);
      await key("x");

      // the project is paid for at once and shows in the scene while it is built
      await key("7");
      expect(await selected()).toBe(
        "Bunks I 8:00 25 chips, 15 water Built once. One more job at a time, and a new crew member to work it. Stopping keeps the progress. Assign Ana Petrov Enter",
      );
      await key("Enter");
      await seconds(page, 300);
      const scene = page.getByRole("img");
      expect([
        await selected(),
        await page
          .locator("li[aria-current=true] [role=progressbar]")
          .getAttribute("aria-valuenow"),
        await scene.getAttribute("aria-label"),
      ]).toEqual([
        "Bunks I 8:00 25 chips, 15 water Built once. One more job at a time, and a new crew member to work it. Stopping keeps the progress. Ana Petrov Stop x",
        "64",
        "The floor plan. Bunks I is being built.",
      ]);

      // finished while watching: the room, the recruit and the level are announced and sounded
      await seconds(page, 165);
      await page.clock.runFor(3000);
      expect(await texts(page, ".notices p")).toEqual([
        "Bunks I built",
        "Ines Duarte joined the crew",
        "Build-out level 4",
      ]);
      expect((await audio(page)).shots.slice(-3)).toEqual([680, 500, 440]);
      // what is left over after the Bunks depends on the seed's mastery rolls
      const rows = await texts(page, "section li");
      expect(rows[0]).toMatch(
        /^Workbench I 5:00 10 chips, 10 water Built once. Opens Hardware. Stopping keeps the progress. Short of \d+ chips, \d+ water Assign Ana Petrov Enter$/,
      );
      expect(rows.slice(1, 4)).toEqual([
        "Lockers I 10:00 15 chips, 10 water Build-out level 10",
        "Generator I 15:00 30 chips, 15 water Build-out level 5",
        "Grow room I 15:00 10 parts, 20 chips, 20 water Build-out level 6",
      ]);
      expect(rows[4]).toMatch(
        /^Antenna I 5:00 10 parts, 15 chips Short of 10 parts, \d+ chips Assign Ana Petrov$/,
      );
      expect(rows.slice(5)).toEqual([
        "Dev desk I 25:00 30 parts, 30 chips, 10 water Build-out level 10",
        "Faraday cage I 30:00 40 parts, 40 chips Build-out level 12",
        "Dead drop I 30:00 30 parts, 40 chips Build-out level 14",
        "Uplink I 6:00 10 parts, 20 chips Build-out level 6",
        "Rack room I 6:00 15 parts, 15 chips Build-out level 7",
        "Implant 10:00 10 parts, 20 chips → 1 implant Build-out level 18",
        "Stash kit 8:00 15 parts, 20 chips → 1 stash kit Build-out level 20",
        "Relay kit 8:00 20 parts, 10 chips → 1 relay kit Build-out level 22",
        "Tripwire kit 6:00 10 parts, 10 chips, 2 burners → 1 tripwire kit Build-out level 19",
        "Server closet II 2:00:00 60 fiber, 30 drives Build-out level 15",
        "Bunks II 1:00:00 40 fiber, 20 drives Build-out level 15",
        "Scissor lift 4:00:00 2 mainframes, 50 core arrays → Rooms build in half the time Build-out level 90",
      ]);
      expect(await texts(page, ".crew li")).toEqual([
        "Ana Petrov everything +3% › idle",
        "Ines Duarte scavenging +10% › idle",
      ]);

      // two slots: the faster miner is offered first, then whoever is left
      await key("1");
      await key("Enter");
      await key("j");
      await key("Enter");
      expect(await texts(page, ".crew li")).toEqual([
        "Ana Petrov everything +3% › Scavenging",
        "Ines Duarte scavenging +10% › Scavenging",
      ]);
      expect(await scene.getAttribute("aria-label")).toBe(
        "The floor plan. Ana Petrov waits by the freight elevator. Ines Duarte waits by the freight elevator.",
      );
      expect(await problems()).toEqual([]);
    },
    TIMEOUT,
  );

  test(
    "a Workbench opens Hardware, its badge cloner opens Break-ins, and a Grow room bed grows greens by itself",
    async () => {
      const page = await browser().newPage({ viewport: { width: 1280, height: 800 } });
      const problems = await open(page);
      const row = (name: string) =>
        page
          .locator("section li", { has: page.locator(".line >> nth=0", { hasText: name }) })
          .first();
      const rowText = async (name: string) =>
        (await texts(page, "section li")).find((t) => t.startsWith(name));
      /** Puts whoever is free on a row for a while, then takes them off if they are still on it. */
      const work = async (department: string, name: string, s: number) => {
        await page.keyboard.press(department);
        await row(name)
          .getByRole("button", { name: /Assign/ })
          .click();
        await seconds(page, s);
        const stop = row(name).getByRole("button", { name: /Stop/ });
        if ((await stop.count()) > 0) await stop.first().click();
      };

      // 291 and 103 bars of scavenging, then 144 and 48 of cleaning: less than was scavenged, whatever was rolled
      await work("1", "E-waste dump", 850);
      await work("1", "Rain barrels", 300);
      await work("5", "Chips", 560);
      await work("5", "Water", 190);
      await work("7", "Bunks I", 590);
      expect(await texts(page, "nav button")).toEqual([
        "1 Scavenging 16",
        "5 Cleaning 14",
        "7 Build-out 4",
        "m Map 1",
        "l Log 2%",
      ]);

      await work("7", "Workbench I", 305);
      expect((await texts(page, "nav button")).slice(-4)).toEqual([
        "6 Hardware 1",
        "7 Build-out 6",
        "m Map 1",
        "l Log 2%",
      ]);

      // parts, then the tug, which is made once and stays
      await work("6", "Parts", 130);
      expect(await rowText("Badge cloner")).toMatch(
        /^Badge cloner 5:00 10 parts, 10 chips → Opens Break-ins Assign (Ana Petrov|Ines Duarte)$/,
      );
      await page.keyboard.press("6");
      await row("Badge cloner")
        .getByRole("button", { name: /Assign/ })
        .click();
      // a job takes its inputs on the next tick, and shows from then on
      await seconds(page, 1);
      expect(await page.getByRole("img").getAttribute("aria-label")).toBe(
        "The floor plan. The workbench is in use.",
      );
      await seconds(page, 289);
      await page.clock.runFor(3000);
      expect(
        await texts(page, ".notices p >> nth=0", "[aria-label=Done] li", "nav button >> nth=1"),
      ).toEqual(["Badge cloner ready", "Badge cloner Opens Break-ins", "2 Break-ins 1"]);
      expect((await audio(page)).shots.at(-2)).toBe(500);
      await page.keyboard.press("2");
      expect(await texts(page, "section li")).toEqual([
        "Office park 5.0 s one of chips, water, parts, handsets mastery 1 Repeats until you stop it. Each haul is one of these, at random, and it waits while the lockers are full of any. Assign Ana Petrov Enter",
        "Phone shop 8.0 s one of fiber, drives, data, coin mastery 1 Break-ins level 15",
        "Branch office 10.0 s one of server boards, coolant, data, coin mastery 1 Break-ins level 30",
        "Depot 12.0 s one of shielding, filters, data, coin mastery 1 Break-ins level 45",
        "Old exchange 14.0 s one of tape, clean terminals, data, coin mastery 1 Break-ins level 60",
        "Dead farm 16.0 s one of bot alloy, wiped cores, data, coin mastery 1 Break-ins level 75",
        "Master key 4:00:00 500 bot alloy, 500 wiped cores → Every break-in takes two finds Break-ins level 90",
      ]);

      // a bed is planted with a key and harvested with nobody on it
      await work("7", "Grow room I", 880);
      await page.keyboard.press("4");
      expect(await texts(page, "[aria-label=Beds] li")).toEqual([
        "Bed 1, empty Plant greens for 2 water b",
        "Bed 2, empty Plant greens for 2 water",
      ]);
      await page.keyboard.press("b");
      expect([
        await texts(page, "[aria-label=Beds] li"),
        await page.getByRole("img").getAttribute("aria-label"),
      ]).toEqual([
        ["Bed 1, greens 5:00", "Bed 2, empty Plant greens for 2 water b"],
        "The floor plan. 1 bed is growing.",
      ]);
      await seconds(page, 300);
      expect([
        (await texts(page, "[aria-label=Beds] li"))[0],
        (await texts(page, ".stock li")).find((t) => t.startsWith("Greens")),
      ]).toEqual(["Bed 1, empty Plant greens for 2 water b", "Greens 4"]);
      expect(await problems()).toEqual([]);
    },
    TIMEOUT,
  );

  test(
    "on seed 7 a link is traced, Block 2 is claimed as Scrappers, and the Commons buys chips",
    async () => {
      const page = await browser().newPage({ viewport: { width: 1280, height: 800 } });
      await page.addInitScript((save) => localStorage.setItem("zer0day.save", save), traceReady());
      const problems = await open(page);
      const key = (k: string) => page.keyboard.press(k);
      const row = (name: string) =>
        page
          .locator("section li", { has: page.locator(".line >> nth=0", { hasText: name }) })
          .first();
      const work = async (department: string, name: string, s: number) => {
        await key(department);
        await row(name)
          .getByRole("button", { name: /Assign/ })
          .click();
        await seconds(page, s);
        const stop = row(name).getByRole("button", { name: /Stop/ });
        if ((await stop.count()) > 0) await stop.first().click();
      };
      const scene = () => page.getByRole("img").getAttribute("aria-label");

      // the map starts with home alone
      await key("m");
      expect([
        new URL(page.url()).hash,
        await texts(page, "section > header", "section li"),
        await scene(),
      ]).toEqual([
        "#/map",
        ["Map 1 of 36 traced", "Home The block, yours Your floor."],
        "The node map: 1 node traced, 1 yours. Selected: Home, yours.",
      ]);

      await work("8", "Trace a link", 480);
      await key("m");
      expect(await texts(page, "section li > .row > .line:first-child")).toEqual([
        "Home The block, yours",
        "Block 1 The block, gangs",
        "Block 2 The block, unclaimed",
        "Block 3 The block, unclaimed",
        "Block 4 The block, unclaimed",
      ]);

      // an implant claims the selected node with Enter, and the cell is set up as Scrappers
      await work("7", "Implant", 590);
      await key("m");
      await key("j");
      await key("j");
      expect((await texts(page, "li[aria-current=true]"))[0]).toBe(
        "Block 2 The block, unclaimed Claim with an implant Enter",
      );
      await key("Enter");
      await page.getByRole("button", { name: "Scrappers", exact: true }).click();
      await page.clock.runFor(3000);
      expect([
        (await texts(page, "li[aria-current=true]"))[0],
        await texts(page, ".notices p"),
        await scene(),
      ]).toEqual([
        // grouped buttons are laid out by CSS, with no text between them
        "Block 2 The block, yours ScrappersStallGrow opRepair benchListening post A trickle of the node's scrap: e-waste and runoff on the block, cable ends and dead disks on the grid, server scrap on the corporate net, shielded scrap on the state net, tape reels on the deep net, bot shells on the dead net. A change costs 200 coin. Install a stash (0)Install a relay (0)Install a tripwire (0) Stash: half again its output. Relay: a quarter more output for neighboring cells. Tripwire: turns half the raids on the cell away alone. Kits come from Build-out. 0 of 3 add-ons",
        ["Block 2 is yours"],
        "The node map: 5 nodes traced, 2 yours. Selected: Block 2, yours.",
      ]);

      // tracing from Block 2 finds the Commons, whose market buys plate once there is a Dead drop
      await work("8", "Trace a link", 360);
      await work("7", "Dead drop I", 1790);
      await key("0");
      expect((await texts(page, "section li"))[0]).toBe(
        "Sell 10 chips 30.0 s 10 chips → 40 coin mastery 1 A run to the market and back. Each sale of a good pays 3% less, down to 30% less, and each step comes back in 5 minutes. Assign Ana Petrov Enter",
      );
      await key("Enter");
      await seconds(page, 31);
      expect(await texts(page, ".stock li >> nth=0")).toEqual(["Coin 40"]);
      // coin stay in the top bar on every view
      await key("1");
      expect([await texts(page, ".stock li >> nth=0"), await problems()]).toEqual([
        ["Coin 40"],
        [],
      ]);
    },
    TIMEOUT,
  );

  test(
    "a department's address survives a reload",
    async () => {
      const page = await browser().newPage();
      await open(page);
      await page.keyboard.press("5");
      expect([new URL(page.url()).hash, await texts(page, "section > header")]).toEqual([
        "#/cleaning",
        ["Cleaning Lv 1"],
      ]);
      await page.reload();
      await mounted(page);
      expect(await texts(page, "section > header")).toEqual(["Cleaning Lv 1"]);
    },
    TIMEOUT,
  );

  test(
    "the scene is a screen of text: the floor plan, with a runner out while a job runs",
    async () => {
      const page = await browser().newPage({ viewport: { width: 1280, height: 800 } });
      await open(page);
      const label = () => page.getByRole("img").getAttribute("aria-label");
      const elevator = async () => {
        const lines = await scene(page);
        const title = lines.findIndex((line) => line.includes("Elevator I"));
        // the plan's first column: the room's name, then its first line inside
        return [lines[title - 1], lines[title], lines[title + 1]].map((line) =>
          line?.split(/[┌┬│]/)[1]?.replace(/─+/, "─").replace(/ +/g, " ").trimEnd(),
        );
      };
      expect([await label(), await elevator()]).toEqual([
        "The floor plan.",
        ["─", "Elevator I", ""],
      ]);

      await page.keyboard.press("Enter");
      await page.clock.fastForward(1500);
      // halfway through the bar Ana is away, which leaves a dot at the door
      expect([await label(), await elevator()]).toEqual([
        "The floor plan. Ana Petrov is out at the e-waste dump.",
        ["─", "Elevator I", " ·"],
      ]);
    },
    TIMEOUT,
  );

  test(
    "n opens Botnets once there is an Uplink: a board is added and fitted, Enter sends it to sweep, and x calls it home",
    async () => {
      const fresh = await browser().newPage();
      const freshProblems = await open(fresh);
      await fresh.keyboard.press("n");
      expect([new URL(fresh.url()).hash, await texts(fresh, "nav button")]).toEqual([
        "",
        ["1 Scavenging 1", "5 Cleaning 1", "7 Build-out 1", "m Map 1", "l Log 1%"],
      ]);

      const page = await browser().newPage();
      await page.addInitScript((save) => localStorage.setItem("zer0day.save", save), botnetReady());
      const problems = await open(page);
      const status = () => texts(page, "section > .line >> nth=0");
      const label = () => page.locator(".scene").getAttribute("aria-label");
      const target = () => texts(page, "li[aria-current=true]");
      await page.keyboard.press("n");
      expect([
        new URL(page.url()).hash,
        await texts(page, "section > header", ".stock li"),
        await status(),
        await target(),
        await label(),
      ]).toEqual([
        "#/botnets",
        [
          "Botnets Command 1",
          "Coin 0",
          "Burners 3",
          "Boards 1",
          "Laptops 0",
          "Towers 0",
          "Racks 0",
          "Clusters 0",
          "Mainframes 0",
          "Patches 0",
        ],
        ["Botnet 1: home, no bots yet"],
        [
          "Sweep Block 1 1 hop Meets lookout (stealth), tagger (firewalls), bruiser (hardening) Groups keep coming until you call it home or every bot is offline. Each one beaten pays loot and Command xp. Add a board first Send the botnet Enter",
        ],
        "Botnet 1: home, no bots yet.",
      ]);

      await page.getByRole("button", { name: "Add a board (1)" }).click();
      expect([await status(), (await target())[0]?.includes("Fit a payload first")]).toEqual([
        ["Botnet 1: home, ready"],
        true,
      ]);
      await page.getByLabel("Payload").selectOption("spam-run");
      // Enter belongs to a focused button, so the focus leaves the one that was clicked
      await page.getByRole("heading", { name: "Botnets" }).click();
      expect([
        await texts(page, ".bots li .line >> nth=0", ".stock li"),
        await page.getByLabel("Payload").inputValue(),
      ]).toEqual([
        [
          "Bot 1, board uptime 180 of 180, firewall 60 of 60",
          "Coin 0",
          "Burners 3",
          "Boards 0",
          "Laptops 0",
          "Towers 0",
          "Racks 0",
          "Clusters 0",
          "Mainframes 0",
          "Patches 0",
        ],
        "spam-run",
      ]);

      // Enter sends it to the selected target, a hop away: a burner, and 5 seconds
      await page.keyboard.press("Enter");
      expect([await status(), await texts(page, ".stock li >> nth=1"), await label()]).toEqual([
        ["Botnet 1: out to Block 1, 5.0 s Call it home x"],
        ["Burners 2"],
        "Botnet 1: out to Block 1, 5.0 s. Bot 1, a board: 100% uptime.",
      ]);
      await seconds(page, 5);
      const drawn = (await scene(page)).map((line) => line.trimEnd());
      expect([await status(), await label(), drawn[1]]).toEqual([
        ["Botnet 1: sweeping Block 1, group 1 Call it home x"],
        "Botnet 1: sweeping Block 1, group 1. Bot 1, a board: 100% uptime. Against lookout.",
        "sweeping Block 1, group 1",
      ]);
      // the bot on the left, the hostile on the right, whatever the lane between them is carrying
      expect(drawn[3]).toMatch(/^board {4}\(====\) \[######\] .* \[######\] {8}lookout$/);

      // x turns it around; home again it says so
      await page.keyboard.press("x");
      expect(await status()).toEqual(["Botnet 1: back from Block 1, 5.0 s"]);
      await page.clock.runFor(5200);
      expect([await status(), await texts(page, ".notices p"), await problems()]).toEqual([
        ["Botnet 1: home, ready"],
        ["The botnet is home"],
        [],
      ]);
      expect(await freshProblems()).toEqual([]);
    },
    TIMEOUT,
  );

  test(
    "with two botnets the panel picks which one it shows, and the targets, recall and scene follow it",
    async () => {
      const page = await browser().newPage();
      await page.addInitScript((save) => localStorage.setItem("zer0day.save", save), twoBotnets());
      const problems = await open(page);
      const status = () => texts(page, "section > .line >> nth=0");
      const label = () => page.locator(".scene").getAttribute("aria-label");
      const pressed = () => texts(page, "[aria-label='Botnet shown'] [aria-pressed=true]");
      await page.keyboard.press("n");
      expect([await texts(page, "[aria-label='Botnet shown'] button"), await pressed()]).toEqual([
        ["Botnet 1", "Botnet 2"],
        ["Botnet 1"],
      ]);
      expect([await status(), await label()]).toEqual([
        ["Botnet 1: home, ready"],
        "Botnet 1: home, ready. Bot 1, a board: 100% uptime.",
      ]);

      // v shows the next one: a tower, with a select for each of its two payloads and two defenses
      await page.keyboard.press("v");
      expect([
        await pressed(),
        await status(),
        await label(),
        await texts(page, ".bots label"),
        await page.getByLabel("Defense 2").inputValue(),
        await lselLayout(page),
      ]).toEqual([
        ["Botnet 2"],
        ["Botnet 2: home, ready"],
        "Botnet 2: home, ready. Bot 1, a tower: 100% uptime.",
        ["Payload 1", "Payload 2", "Defense 1", "Defense 2"],
        "lockdown",
        LSEL_LAYOUT,
      ]);

      // Enter sends the one shown; the first stays home
      await page.keyboard.press("Enter");
      expect(await status()).toEqual(["Botnet 2: out to Block 1, 5.0 s Call it home x"]);
      await page.getByRole("button", { name: "Botnet 1" }).click();
      expect([await status(), await label()]).toEqual([
        ["Botnet 1: home, ready"],
        "Botnet 1: home, ready. Bot 1, a board: 100% uptime.",
      ]);
      // recalled 2 seconds out, it has 2 seconds back
      await seconds(page, 2);
      await page.keyboard.press("v");
      await page.keyboard.press("x");
      expect([await status(), await label(), await problems()]).toEqual([
        ["Botnet 2: back from Block 1, 2.0 s"],
        "Botnet 2: back from Block 1, 2.0 s. Bot 1, a tower: 100% uptime.",
        [],
      ]);
    },
    TIMEOUT,
  );

  test(
    "the factions met: standing, three offers, crew to hire; the inbox's choices do what they say",
    async () => {
      const page = await browser().newPage();
      await page.addInitScript(
        (save) => localStorage.setItem("zer0day.save", save),
        factionsReady(),
      );
      const problems = await open(page);
      const commons = page.getByRole("article", { name: "The Commons" });
      await page.keyboard.press("f");
      expect([
        new URL(page.url()).hash,
        await texts(page, "section > header"),
        await commons.locator(".line >> nth=0").textContent(),
        await commons.locator("li").count(),
      ]).toEqual(["#/factions", ["Factions 1 met"], "+ The Commons Trusted · 30", 3]);

      await commons.getByRole("button", { name: "Hire" }).first().click();
      expect(await texts(page, ".crew li")).toEqual([
        "Ana Petrov everything +3% › idle",
        "Bea Lindqvist hydroponics +15% › idle",
      ]);

      await page.keyboard.press("i");
      const harvest = page.getByRole("article", { name: "Short harvest" });
      expect(await texts(page, "article li")).toEqual([
        "Send 50 meals: −50 meals, the Commons +8 Choose",
        "Sell them at double: −50 meals, +750 coin, the Commons −4, the Conglomerate +2 Choose",
        "Decline: nothing Choose",
      ]);
      await harvest.getByRole("button", { name: "Choose" }).first().click();
      await page.keyboard.press("f");
      expect([
        await commons.locator(".line >> nth=0").textContent(),
        await texts(page, ".stock li >> nth=0"),
        await problems(),
      ]).toEqual(["+ The Commons Trusted · 38", ["Coin 100"], []]);

      // meals found, one event seen, two of the crew: 2% of the game
      await page.keyboard.press("l");
      expect(await texts(page, "section > header", "section dl dt")).toEqual([
        "Log 2%",
        "Items found",
        "Masteries at 99",
        "Hostiles beaten",
        "Nodes held",
        "Vaults cleared",
        "Events seen",
        "Crew",
      ]);
    },
    TIMEOUT,
  );

  test(
    "with reduced motion the scene holds still while the game runs",
    async () => {
      const page = await browser().newPage({ reducedMotion: "reduce" });
      await open(page);
      await page.keyboard.press("Enter");
      await page.clock.fastForward(1000);
      const before = await scene(page);
      await page.clock.fastForward(4000);
      const after = await scene(page);
      expect(await texts(page, ".stock li >> nth=1")).toEqual(["E-waste 1"]);
      // the runner stands at the door for as long as the job runs
      expect([before.filter((line) => line.includes(">")).length, after]).toEqual([1, before]);
    },
    TIMEOUT,
  );

  test(
    "sound starts with the first key press, plays what happens live, and stays off once muted",
    async () => {
      const page = await browser().newPage();
      const problems = await open(page);
      const soundOn = () =>
        page.getByRole("button", { name: "Sound" }).getAttribute("aria-pressed");
      expect([await audio(page), await soundOn()]).toEqual([
        { contexts: 0, shots: [], calls: [] },
        "true",
      ]);

      // the key press makes and starts the one context; the assign blip, then the bar finishing 3 s later
      await page.keyboard.press("Enter");
      await page.clock.runFor(3000);
      expect(await audio(page)).toEqual({ contexts: 1, shots: [106, 114], calls: ["resume"] });

      // ten more bars and a level-up, caught up in one jump: silence
      await page.clock.fastForward(33_000);
      expect(await texts(page, ".stock li >> nth=1")).toEqual(["E-waste 12"]);
      expect((await audio(page)).shots).toEqual([106, 114]);

      await page.keyboard.press("s");
      await page.clock.runFor(3000);
      // a context the browser could not start is asked again on every key press, so count only the end
      const muted = await audio(page);
      expect([muted.contexts, muted.shots, muted.calls.at(-1), await soundOn()]).toEqual([
        1,
        [106, 114],
        "suspend",
        "false",
      ]);

      // the setting is kept on this device, and a muted game never opens audio
      await page.reload();
      await mounted(page);
      await page.keyboard.press("Enter");
      expect([await audio(page), await soundOn()]).toEqual([
        { contexts: 0, shots: [], calls: [] },
        "false",
      ]);
      await page.keyboard.press("s");
      expect([await audio(page), await soundOn()]).toEqual([
        { contexts: 1, shots: [], calls: ["resume"] },
        "true",
      ]);
      expect(await problems()).toEqual([]);
    },
    TIMEOUT,
  );
});
