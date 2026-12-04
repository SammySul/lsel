import { describe, expect, test } from "bun:test";
import { bountyTokens } from "../content/contracts.ts";
import { apply } from "./commands.ts";
import { fitContracts } from "./factions.ts";
import { run, squat } from "./fixture.ts";
import { HOME, type NodeId } from "./map.ts";
import { crewSlots, marketOpen, rankOf } from "./rules.ts";
import type { GameState } from "./state.ts";
import { tick } from "./tick.ts";

// seed 7: Grid 3 is the Commons', past Block 2
const [BLOCK_2, GRID_3] = [2, 7] as [NodeId, NodeId];

/** A floor that has met the Commons, with this standing and setup. */
const met = (commons: number, setup: Partial<GameState> = {}) => {
  const state = squat(
    { "dead-drop": 1 },
    { revealed: [HOME, BLOCK_2, GRID_3], standing: { commons }, ...setup },
  );
  fitContracts(state);
  return state;
};

const sellMeals = (state: GameState) => {
  apply(state, { kind: "assign", crew: "ana-petrov", action: "sell-meals" });
  run(state, 146);
  return state.items.coin;
};

describe("standing", () => {
  test("sets the market's prices by rank, and closes it while Hostile", () => {
    const at = (commons: number) => sellMeals(met(commons, { items: { meal: 5 } }));
    expect([at(-60), at(-20), at(0), at(30), at(80)]).toEqual([undefined, 60, 75, 83, 90]);
    expect([marketOpen(met(-50), "commons"), marketOpen(met(-49), "commons")]).toEqual([
      false,
      true,
    ]);
  });

  test("rises with each run through a market, and its rival loses a quarter of it", () => {
    const state = met(0, { items: { meal: 5 } });
    sellMeals(state);
    expect(state.standing).toEqual({ commons: 0.5, conglomerate: -0.12 });
  });

  test("can't pass 69 while the rival is Allied, so each pair ends with one ally at most", () => {
    const state = met(68, { standing: { commons: 68, conglomerate: 75 }, items: { meal: 50 } });
    for (let i = 0; i < 3; i++) apply(state, { kind: "gift", faction: "commons" });
    expect([state.standing.commons, rankOf(state, "commons")]).toEqual([69, "trusted"]);
  });

  test("gifts are worth less each time in a day: 3, then 2, then 1", () => {
    const state = met(0, { items: { meal: 30 } });
    const after = [1, 2, 3].map(() => {
      apply(state, { kind: "gift", faction: "commons" });
      return state.standing.commons;
    });
    expect([after, state.items.meal]).toEqual([[3, 5, 6], 0]);
  });
});

describe("contracts", () => {
  test("three at a time from each faction that deals with you: none while Wary", () => {
    const counts = [-20, 0].map((commons) => met(commons).contracts.length);
    expect(counts).toEqual([0, 3]);
  });

  test("a hand-over pays its coin and standing, and a new offer takes its place", () => {
    const state = met(0, { items: { meal: 99, water: 99, parts: 99, data: 99 } });
    const [first] = state.contracts;
    if (first === undefined || first.kind === "bounty") throw new Error("no hand-over");
    apply(state, { kind: "fulfill", contract: 0 });
    // a build request is worth 4
    expect([
      first.kind,
      state.items.coin,
      state.standing.commons,
      state.items[first.item],
      state.contracts.length,
    ]).toEqual(["build", first.coin, 4, 99 - first.amount, 3]);
  });

  test("renew every day of play", () => {
    const state = met(0);
    const before = JSON.stringify(state.contracts);
    state.ticks = 431_999;
    tick(state);
    expect([state.day, JSON.stringify(state.contracts) === before]).toEqual([1, false]);
  });

  test("a bounty pays a token of its faction for about every five hostiles it asks for", () => {
    expect([5, 7, 8, 12, 13, 15].map(bountyTokens)).toEqual([1, 1, 2, 2, 3, 3]);
  });

  test("a bounty counts the hostiles knocked offline where it says, and pays once there are enough", () => {
    const state = met(0);
    state.bounty = {
      kind: "bounty",
      faction: "commons",
      hostile: "lookout",
      node: BLOCK_2,
      amount: 1,
      coin: 25,
      beaten: 0,
    };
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
        op: { kind: "sweep", node: BLOCK_2, phase: "fight", hops: 1, waitMs: 0, wave: 0, foes: [] },
      },
    ];
    const op = state.botnets[0]?.op;
    if (!op) throw new Error("no op");
    op.foes = [{ kind: "lookout", uptime: 1, firewall: 0, cooldownMs: 3000 }];
    const events = run(state, 20).filter((e) => e.kind === "contract-done");
    expect([
      events,
      state.bounty as unknown,
      state.items.coin,
      state.items["commons-tokens"],
    ]).toEqual([[{ kind: "contract-done", faction: "commons" }], null, 25, 1]);
  });
});

describe("war", () => {
  test("starts when a botnet goes for a faction's node: a large loss, the market and contracts gone", () => {
    const state = met(10, {
      rooms: { closet: 1, "freight-elevator": 1, cleanroom: 1, uplink: 1 },
      items: { burner: 2 },
      botnets: [
        {
          bots: [
            {
              rig: "board",
              payloads: [{ id: "fuzzer", cooldownMs: 0 }],
              defenses: [],
              uptime: 180,
              firewall: 60,
              patchMs: 0,
            },
          ],
          op: null,
        },
      ],
    });
    const events = apply(state, { kind: "launch", botnet: 0, op: "garrison", node: GRID_3 });
    expect([
      events.map((e) => e.kind),
      state.wars,
      state.standing.commons,
      marketOpen(state, "commons"),
      state.contracts,
    ]).toEqual([["botnet-launched", "rank-changed", "war-started"], ["commons"], -50, false, []]);
  });

  test("ends with a tribute of 300 coin a tier, back at Wary", () => {
    const state = met(-80, { wars: ["commons"], items: { coin: 700 } });
    apply(state, { kind: "peace", faction: "commons" });
    expect([state.wars, state.items.coin, rankOf(state, "commons")]).toEqual([[], 100, "wary"]);
  });
});

describe("crew", () => {
  test("a faction that trusts you has crew to hire for coin", () => {
    const at = (commons: number) => {
      const state = met(commons, { items: { coin: 500 } });
      apply(state, { kind: "hire", crew: "bea-lindqvist" });
      return [state.crew, state.items.coin];
    };
    expect([at(20), at(30)]).toEqual([
      [["ana-petrov"], 500],
      [["ana-petrov", "bea-lindqvist"], 100],
    ]);
  });

  test("the Commons' capstone, at Allied, is one more job at a time", () => {
    expect([crewSlots(met(69)), crewSlots(met(70))]).toEqual([1, 2]);
  });
});

describe("the inbox", () => {
  test("gets an event every 2 to 4 hours of open play, and none while away", () => {
    const away = met(0, { storyMs: 200 });
    tick(away);
    const live = met(0, { storyMs: 200 });
    const events = tick(live, true);
    expect([away.inbox, live.inbox.length, events.map((e) => e.kind)]).toEqual([
      [],
      1,
      ["story-arrived"],
    ]);
  });

  test("a choice pays what it costs and does what it says; one that can't be paid is refused", () => {
    const state = met(0, { inbox: ["short-harvest"], items: { meal: 49 } });
    const refused = apply(state, { kind: "choose", story: "short-harvest", choice: 0 });
    state.items.meal = 50;
    apply(state, { kind: "choose", story: "short-harvest", choice: 0 });
    expect([refused, state.items.meal, state.standing.commons, state.inbox]).toEqual([
      [],
      0,
      8,
      [],
    ]);
  });
});

describe("raids", () => {
  /** A Scrappers cell on Block 2, which borders the gangs' Grid 2. */
  const cell = (addons: GameState["cells"][number]["addons"] = []) =>
    met(0, {
      revealed: [HOME, BLOCK_2, 6 as NodeId],
      cells: [{ node: BLOCK_2, spec: "scrappers", addons, stored: 0 }],
      raidMs: 200,
    });

  test("start only in open play, on a cell next to a gang, and halve its output", () => {
    const away = cell();
    tick(away);
    const live = cell();
    tick(live, true);
    run(live, 199);
    expect([away.raid, live.raid, live.items]).toEqual([
      null,
      { node: BLOCK_2, tier: 2 },
      { "e-waste": 1, runoff: 1 },
    ]);
  });

  test("two tripwires turn every raid away by themselves", () => {
    const state = cell(["tripwire", "tripwire"]);
    state.inbox = ["toll"];
    const events = apply(state, { kind: "choose", story: "toll", choice: 1 });
    expect([events.map((e) => e.kind), state.raid]).toEqual([
      ["raid-repelled", "story-done"],
      null,
    ]);
  });
});
