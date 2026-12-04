import { describe, expect, test } from "bun:test";
import { assign, run, squat } from "./fixture.ts";
import { LEVELS } from "./levels.ts";
import { HOME, type NodeId } from "./map.ts";
import { actionLock, actionShown } from "./rules.ts";
import type { GameState } from "./state.ts";

// seed 7: Grid 2 (gangs) leads on to Corp 1 (gangs) and Corp 2 (the Conglomerate)
const [BLOCK_2, GRID_2, CORP_1, CORP_2] = [2, 6, 11, 12] as [NodeId, NodeId, NodeId, NodeId];

const cell = (node: NodeId) => ({ node, spec: null, addons: [], stored: 0 });

/** Scavenging at level 30, with the way to the corporate net traced, and this setup. */
const scavenger = (setup: Partial<GameState> = {}, rooms: GameState["rooms"] = {}) =>
  squat(rooms, {
    xp: { scavenging: LEVELS.toReachNext(29) ?? 0 },
    revealed: [HOME, BLOCK_2, GRID_2, CORP_1, CORP_2],
    ...setup,
  });

describe("the corporate net's resources", () => {
  test("need a node of yours there, or the Conglomerate's trust; a grid node is not enough", () => {
    const locks = [
      scavenger(),
      scavenger({ cells: [cell(GRID_2)] }),
      scavenger({ standing: { conglomerate: 24 } }),
      scavenger({ standing: { conglomerate: 25 } }),
      scavenger({ cells: [cell(CORP_1)] }),
      scavenger({ standing: { conglomerate: 80 }, wars: ["conglomerate"] }),
    ].map((state) => actionLock(state, "server-scrap"));
    const shut = { kind: "access", tier: 3 } as const;
    expect(locks).toEqual([shut, shut, shut, null, null, shut]);
  });

  test("server scrap is cleaned into server boards and coolant, and those make a controller", () => {
    const state = scavenger({ cells: [cell(CORP_1)], items: { water: 1 } }, { workbench: 1 });
    assign(state, "server-scrap");
    // 8 s at Ana's 206 ms a tick is 39 ticks a haul
    run(state, 6 * 39);
    const scavenged = state.items["server-scrap"];
    state.xp.cleaning = LEVELS.toReachNext(31) ?? 0;
    assign(state, "server-boards");
    run(state, 2 * 39);
    assign(state, "coolant");
    run(state, 39);
    const cleaned = { ...state.items };
    state.xp.hardware = LEVELS.toReachNext(29) ?? 0;
    assign(state, "controllers");
    run(state, 60);
    expect([scavenged, cleaned, state.items]).toEqual([
      6,
      { "server-scrap": 0, water: 0, "server-boards": 2, coolant: 1 },
      { "server-scrap": 0, water: 0, "server-boards": 0, coolant: 0, controllers: 1 },
    ]);
  });

  test("Scrappers on a corporate node give server scrap", () => {
    const state = scavenger({ cells: [{ ...cell(CORP_1), spec: "scrappers" }] });
    run(state, 100);
    expect(state.items).toEqual({ "server-scrap": 1 });
  });

  test("rooms of level III need Server closet III, and the Conglomerate buys controllers once traced", () => {
    const state = scavenger({}, { bunks: 2, closet: 2, "dead-drop": 1 });
    state.xp.buildout = LEVELS.toReachNext(29) ?? 0;
    const before = [
      actionShown(state, "bunks-3"),
      actionLock(state, "bunks-3"),
      actionLock(state, "closet-3"),
    ];
    state.rooms.closet = 3;
    const untraced = scavenger({ revealed: [HOME, BLOCK_2, GRID_2] }, { "dead-drop": 1 });
    expect([
      before,
      actionLock(state, "bunks-3"),
      actionShown(untraced, "sell-controllers"),
      actionShown(state, "sell-controllers"),
    ]).toEqual([[true, { kind: "closet", level: 3 }, null], null, false, true]);
  });
});
