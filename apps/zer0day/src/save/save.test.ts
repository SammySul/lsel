import { describe, expect, test } from "bun:test";
import { apply } from "../sim/commands.ts";
import { type Bot, newGame, type Op } from "../sim/state.ts";
import { eventful, summarize } from "../sim/summary.ts";
import { tick } from "../sim/tick.ts";
import { exportString, importString, parseDocument, playedMs, toDocument } from "./document.ts";

/** A game a few minutes in: scavenging, with some e-waste. */
function played() {
  const state = newGame(7);
  apply(state, { kind: "assign", crew: "ana-petrov", action: "ewaste-dump" });
  for (let i = 0; i < 1000; i++) tick(state);
  return state;
}

describe("a save", () => {
  test("goes through text and comes back as the same game", () => {
    const state = played();
    const text = exportString(toDocument(state, 1_800_000_000_000));
    expect([text.startsWith("zer0day:"), importString(text)]).toEqual([
      true,
      { ok: true, doc: { game: "zer0day", version: 4, savedAt: 1_800_000_000_000, state } },
    ]);
  });

  test("goes through JSON and comes back as the same game", () => {
    const state = played();
    state.revealed.push(2 as never);
    state.cells.push({ node: 2 as never, spec: "scrappers", addons: ["stash"], stored: 0.25 });
    state.beds = [{ crop: "greens", progressMs: 1000 }, null];
    state.botnets = [{ bots: [BOT], op: OP }];
    state.ops = { lure: 20.4, command: 10 };
    state.vaults = ["pawn-shop"];
    state.patchAt = 0.6;
    state.standing = { commons: 31.5, conglomerate: -7.88 };
    state.wars = ["bureau"];
    state.contracts = [
      { kind: "delivery", faction: "commons", item: "meal", amount: 12, coin: 168 },
      {
        kind: "bounty",
        faction: "commons",
        hostile: "dealer",
        node: 2 as never,
        amount: 6,
        coin: 150,
      },
    ];
    state.bounty = {
      kind: "bounty",
      faction: "commons",
      hostile: "lookout",
      node: 2 as never,
      amount: 9,
      coin: 225,
      beaten: 4,
    };
    state.day = 3;
    state.gifts = { commons: 2 };
    state.charters = { commons: 1 };
    state.inbox = ["toll", "outage"];
    state.seen = ["toll", "outage", "asylum"];
    state.storyMs = 1234.5;
    state.raid = { node: 2 as never, tier: 1 };
    state.raidMs = 99;
    state.found = ["e-waste", "line-surge"];
    state.beaten = ["lookout", "owner"];
    const doc = toDocument(state, 5);
    expect(parseDocument(JSON.parse(JSON.stringify(doc)))).toEqual({ ok: true, doc });
  });

  test("a game that continues from its save is the game that never stopped", () => {
    const live = played();
    // a botnet on its way to sweep Block 2, with patches for the fight
    live.revealed.push(2 as never);
    live.items.patch = 5;
    live.botnets = [{ bots: [BOT], op: { ...OP, phase: "out", waitMs: 5000, foes: [] } }];
    const saved = importString(exportString(toDocument(structuredClone(live), 0)));
    if (!saved.ok) throw new Error(saved.reason);
    for (let i = 0; i < 5000; i++) {
      tick(live);
      tick(saved.doc.state);
    }
    expect(saved.doc.state).toEqual(live);
  });

  test("knows its play time from its ticks", () => {
    expect(playedMs(toDocument(played(), 0))).toBe(200_000);
  });

  test("anything else is refused, with the reason", () => {
    const state = played();
    const doc = toDocument(state, 0);
    const broken = (change: (d: Record<string, unknown>) => void) => {
      const copy = JSON.parse(JSON.stringify(doc));
      change(copy);
      return parseDocument(copy);
    };
    expect([
      importString("hello"),
      importString("zer0day:%%%"),
      broken((d) => {
        d.version = 5;
      }),
      broken((d) => {
        delete d.savedAt;
      }),
      broken((d) => {
        (d.state as { items: Record<string, number> }).items.gold = 5;
      }),
      broken((d) => {
        (d.state as { items: Record<string, number> }).items["e-waste"] = -1;
      }),
      broken((d) => {
        (d.state as { jobs: Record<string, unknown> }).jobs["tomas-greer"] = {
          action: "ewaste-dump",
          progressMs: 0,
          phase: "new",
        };
      }),
      broken((d) => {
        (d.state as { cells: unknown[] }).cells.push({ node: 9, ...CELL });
      }),
      broken((d) => {
        (d.state as { cells: unknown[] }).cells.push({ node: 99, ...CELL });
      }),
      broken((d) => {
        (d.state as { cells: unknown[] }).cells.push({ node: 0, ...CELL });
      }),
      broken((d) => {
        (d.state as { botnets: unknown[] }).botnets.push({ bots: [], op: OP });
      }),
      broken((d) => {
        (d.state as { patchAt: number }).patchAt = 0.5;
      }),
      broken((d) => {
        (d.state as { raid: unknown }).raid = { node: 2, tier: 1 };
      }),
      broken((d) => {
        (d.state as { standing: Record<string, number> }).standing["commons"] = 120;
      }),
    ]).toEqual([
      { ok: false, reason: "not a zer0day save" },
      { ok: false, reason: "the text is damaged" },
      { ok: false, reason: "version: Invalid type: Expected 4 but received 5" },
      { ok: false, reason: "savedAt is missing" },
      {
        ok: false,
        reason:
          'state.items.gold: Invalid type: Expected ("coin" | "e-waste" | "runoff" | "handsets" | "greens" | "chips" | "water" | "burner" | "parts" | "meal" | "data" | "implant" | "stash-kit" | "relay-kit" | "tripwire-kit" | "cable-ends" | "dead-disks" | "fiber" | "drives" | "board" | "circuits" | "laptop" | "server-scrap" | "server-boards" | "coolant" | "controllers" | "tower" | "shielded-scrap" | "shielding" | "filters" | "power-supplies" | "rack" | "tape-reels" | "tape" | "clean-terminals" | "processors" | "cluster" | "bot-shells" | "bot-alloy" | "wiped-cores" | "core-arrays" | "mainframe" | "tablets" | "notebooks" | "radios" | "terminals" | "bot-cores" | "beans" | "grain" | "peppers" | "fruit" | "mushrooms" | "hearty-meal" | "square-meal" | "hot-meal" | "fresh-meal" | "feast" | "ping-flood" | "syn-flood" | "fuzzer" | "stack-smash" | "spam-run" | "spear-phish" | "packet-filter" | "lockdown" | "proxy-chain" | "patch" | "brokers-ledger" | "toll-tag" | "line-surge" | "token-box" | "commons-tokens" | "conglomerate-tokens" | "bureau-tokens" | "archivists-tokens" | "zero-click" | "mirror-rack" | "forged-pass" | "scrambler" | "bookworm" | "reflector" | "swarm-call" | "root-key") but received "gold"',
      },
      { ok: false, reason: "state.items.e-waste: Invalid value: Expected >=0 but received -1" },
      { ok: false, reason: "state: a job belongs to someone not on the roster" },
      { ok: false, reason: "state: a cell is in a node not on the map" },
      {
        ok: false,
        reason: "state.cells.0.node: Invalid value: Expected <=35 but received 99",
      },
      { ok: false, reason: "state: two cells share a node, or one is at home" },
      { ok: false, reason: "state: a botnet is out at a node not on the map" },
      {
        ok: false,
        reason:
          "state.patchAt: Invalid type: Expected (0 | 0.2 | 0.4 | 0.6 | 0.8) but received 0.5",
      },
      { ok: false, reason: "state: a raid is on a node that is not a cell of yours" },
      {
        ok: false,
        reason: "state.standing.commons: Invalid value: Expected <=100 but received 120",
      },
    ]);
  });

  test("a version 1 save, from before botnets and factions, is read as a game with none of either, and what it holds as found", () => {
    const {
      botnets,
      ops,
      vaults,
      patchAt,
      standing,
      wars,
      contracts,
      bounty,
      day,
      gifts,
      charters,
      inbox,
      seen,
      storyMs,
      raid,
      raidMs,
      found,
      beaten,
      ...old
    } = played();
    const read = parseDocument({ game: "zer0day", version: 1, savedAt: 7, state: old });
    expect([botnets, ops, vaults, patchAt, found, beaten, read]).toEqual([
      [],
      {},
      [],
      0.4,
      ["e-waste"],
      [],
      { ok: true, doc: { game: "zer0day", version: 4, savedAt: 7, state: played() } },
    ]);
  });
});

const CELL = { spec: null, addons: [], stored: 0 };

const BOT: Bot = {
  rig: "board",
  payloads: [{ id: "spam-run", cooldownMs: 1200 }],
  defenses: ["lockdown"],
  uptime: 141.5,
  firewall: 12.25,
  patchMs: 4000,
};

/** Mid-fight on Block 2, which the saves above have traced. */
const OP: Op = {
  kind: "sweep",
  node: 2 as never,
  phase: "fight",
  hops: 1,
  waitMs: 0,
  wave: 3,
  foes: [{ kind: "tagger", uptime: 36, firewall: 28.168, cooldownMs: -200 }],
};

describe("the away summary", () => {
  test("lists what changed: items, levels, rooms, crew and nodes", () => {
    const before = newGame(7);
    before.items = { chips: 25, water: 15 };
    before.xp.buildout = 0;
    const after = structuredClone(before);
    apply(after, { kind: "assign", crew: "ana-petrov", action: "bunks-1" });
    for (let i = 0; i < 3000; i++) tick(after);
    after.revealed.push(1 as never);
    expect(summarize(before, after, 600_000)).toEqual({
      awayMs: 600_000,
      items: [
        { item: "chips", change: -25 },
        { item: "water", change: -15 },
      ],
      levels: [{ department: "buildout", from: 1, to: 4 }],
      rooms: [{ room: "bunks", level: 1 }],
      unlocks: [],
      crew: ["ines-duarte"],
      traced: [1 as never],
      claimed: [],
      skills: [],
      vaults: [],
      full: [],
    });
  });

  test("of a quiet time away has nothing to show", () => {
    const state = newGame(7);
    const later = structuredClone(state);
    for (let i = 0; i < 100; i++) tick(later);
    expect([
      eventful(summarize(state, later, 20_000)),
      eventful(summarize(state, played(), 0)),
    ]).toEqual([false, true]);
  });
});
