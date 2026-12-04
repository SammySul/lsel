import { describe, expect, test } from "bun:test";
import { botnetCount } from "./botnets.ts";
import { assign, run, squat } from "./fixture.ts";
import { LEVELS } from "./levels.ts";
import { HOME, type NodeId } from "./map.ts";
import { actionLock, actionShown } from "./rules.ts";
import type { GameState } from "./state.ts";

// seed 7: Grid 2, Corp 2 and State 2 lead on to Deep 1 (rogue bots) and Deep 2 (the Archivists)
const [BLOCK_2, GRID_2, CORP_2, STATE_2, DEEP_1, DEEP_2] = [2, 6, 12, 18, 23, 24] as NodeId[] as [
  NodeId,
  NodeId,
  NodeId,
  NodeId,
  NodeId,
  NodeId,
];

const cell = (node: NodeId) => ({ node, spec: null, addons: [], stored: 0 });

/** Scavenging at level 60, with the way to the deep net traced, and this setup. */
const scavenger = (setup: Partial<GameState> = {}, rooms: GameState["rooms"] = {}) =>
  squat(rooms, {
    xp: { scavenging: LEVELS.toReachNext(59) ?? 0 },
    revealed: [HOME, BLOCK_2, GRID_2, CORP_2, STATE_2, DEEP_1, DEEP_2],
    ...setup,
  });

describe("the deep net's resources", () => {
  test("need a node of yours there, or the Archivists' trust; a state node is not enough", () => {
    const locks = [
      scavenger(),
      scavenger({ cells: [cell(STATE_2)] }),
      scavenger({ standing: { archivists: 24 } }),
      scavenger({ standing: { archivists: 25 } }),
      scavenger({ cells: [cell(DEEP_1)] }),
      scavenger({ standing: { archivists: 80 }, wars: ["archivists"] }),
    ].map((state) => actionLock(state, "tape-reels"));
    const shut = { kind: "access", tier: 5 } as const;
    expect(locks).toEqual([shut, shut, shut, null, null, shut]);
  });

  test("tape reels are cleaned into tape and clean terminals, and those make a processor", () => {
    const state = scavenger({ cells: [cell(DEEP_1)], items: { water: 1 } }, { workbench: 1 });
    assign(state, "tape-reels");
    // 12 s at Ana's 206 ms a tick is 59 ticks a haul
    run(state, 6 * 59);
    const scavenged = state.items["tape-reels"];
    state.xp.cleaning = LEVELS.toReachNext(61) ?? 0;
    assign(state, "tape");
    run(state, 2 * 59);
    assign(state, "clean-terminals");
    run(state, 59);
    const cleaned = { ...state.items };
    state.xp.hardware = LEVELS.toReachNext(59) ?? 0;
    assign(state, "processors");
    run(state, 68);
    expect([scavenged, cleaned, state.items]).toEqual([
      6,
      { "tape-reels": 0, water: 0, tape: 2, "clean-terminals": 1 },
      { "tape-reels": 0, water: 0, tape: 0, "clean-terminals": 0, processors: 1 },
    ]);
  });

  test("Scrappers on a deep node give tape reels", () => {
    const state = scavenger({ cells: [{ ...cell(DEEP_1), spec: "scrappers" }] });
    run(state, 100);
    expect(state.items).toEqual({ "tape-reels": 1 });
  });
});

describe("the rooms of level V", () => {
  test("come after level IV, need Server closet V, and the Archivists buy processors once traced", () => {
    const state = scavenger({}, { bunks: 4, uplink: 3, closet: 4, "dead-drop": 1 });
    state.xp.buildout = LEVELS.toReachNext(59) ?? 0;
    const before = [
      actionShown(state, "bunks-5"),
      actionShown(state, "uplink-5"),
      actionLock(state, "bunks-5"),
      actionLock(state, "closet-5"),
    ];
    state.rooms.closet = 5;
    const untraced = scavenger({ revealed: [HOME, BLOCK_2, GRID_2, CORP_2] }, { "dead-drop": 1 });
    expect([
      before,
      actionLock(state, "bunks-5"),
      actionShown(untraced, "sell-processors"),
      actionShown(state, "sell-processors"),
    ]).toEqual([[true, false, { kind: "closet", level: 5 }, null], null, false, true]);
  });

  test("Uplink V takes tape, clean terminals and processors, and gives the third botnet", () => {
    const state = squat(
      { closet: 5, uplink: 4 },
      {
        xp: { buildout: LEVELS.toReachNext(92) ?? 0 },
        items: { tape: 250, "clean-terminals": 125, processors: 30 },
      },
      "uplink-5",
    );
    const counts = [botnetCount(state)];
    // five hours at Ana's 206 ms a tick
    run(state, 87_379);
    counts.push(botnetCount(state));
    expect([state.rooms.uplink, counts, state.items]).toEqual([
      5,
      [2, 3],
      { tape: 0, "clean-terminals": 0, processors: 0 },
    ]);
  });
});
