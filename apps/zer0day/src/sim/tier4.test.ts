import { describe, expect, test } from "bun:test";
import { assign, run, squat } from "./fixture.ts";
import { LEVELS } from "./levels.ts";
import { HOME, type NodeId } from "./map.ts";
import { actionLock, actionShown } from "./rules.ts";
import type { GameState } from "./state.ts";

// seed 7: Corp 1 and Corp 2 lead on to State 1 (the Bureau) and State 2 (gangs)
const [BLOCK_2, GRID_2, CORP_1, CORP_2] = [2, 6, 11, 12] as [NodeId, NodeId, NodeId, NodeId];
const [STATE_1, STATE_2] = [17, 18] as [NodeId, NodeId];

const cell = (node: NodeId) => ({ node, spec: null, addons: [], stored: 0 });

/** Scavenging at level 45, with the way to the state net traced, and this setup. */
const scavenger = (setup: Partial<GameState> = {}, rooms: GameState["rooms"] = {}) =>
  squat(rooms, {
    xp: { scavenging: LEVELS.toReachNext(44) ?? 0 },
    revealed: [HOME, BLOCK_2, GRID_2, CORP_1, CORP_2, STATE_1, STATE_2],
    ...setup,
  });

describe("the state net's resources", () => {
  test("need a node of yours there, or the Bureau's trust; a corporate node is not enough", () => {
    const locks = [
      scavenger(),
      scavenger({ cells: [cell(CORP_1)] }),
      scavenger({ standing: { conglomerate: 80 } }),
      scavenger({ standing: { bureau: 24 } }),
      scavenger({ standing: { bureau: 25 } }),
      scavenger({ cells: [cell(STATE_2)] }),
      scavenger({ standing: { bureau: 80 }, wars: ["bureau"] }),
    ].map((state) => actionLock(state, "shielded-scrap"));
    const shut = { kind: "access", tier: 4 } as const;
    expect(locks).toEqual([shut, shut, shut, shut, null, null, shut]);
  });

  test("shielded scrap is cleaned into shielding and filters, and those make a power supply", () => {
    const state = scavenger({ cells: [cell(STATE_2)], items: { water: 1 } }, { workbench: 1 });
    assign(state, "shielded-scrap");
    // 10 s at Ana's 206 ms a tick is 49 ticks a haul
    run(state, 6 * 49);
    const scavenged = state.items["shielded-scrap"];
    state.xp.cleaning = LEVELS.toReachNext(46) ?? 0;
    assign(state, "shielding");
    run(state, 2 * 49);
    assign(state, "filters");
    run(state, 49);
    const cleaned = { ...state.items };
    state.xp.hardware = LEVELS.toReachNext(44) ?? 0;
    assign(state, "power-supplies");
    run(state, 60);
    expect([scavenged, cleaned, state.items]).toEqual([
      6,
      { "shielded-scrap": 0, water: 0, shielding: 2, filters: 1 },
      { "shielded-scrap": 0, water: 0, shielding: 0, filters: 0, "power-supplies": 1 },
    ]);
  });

  test("Scrappers on a state node give shielded scrap", () => {
    const state = scavenger({ cells: [{ ...cell(STATE_2), spec: "scrappers" }] });
    run(state, 100);
    expect(state.items).toEqual({ "shielded-scrap": 1 });
  });

  test("rooms of level IV need Server closet IV, and the Bureau buys power supplies once traced", () => {
    const state = scavenger({}, { bunks: 3, closet: 3, "dead-drop": 1 });
    state.xp.buildout = LEVELS.toReachNext(44) ?? 0;
    const before = [
      actionShown(state, "bunks-4"),
      actionLock(state, "bunks-4"),
      actionLock(state, "closet-4"),
    ];
    state.rooms.closet = 4;
    const untraced = scavenger({ revealed: [HOME, BLOCK_2, GRID_2, CORP_2] }, { "dead-drop": 1 });
    expect([
      before,
      actionLock(state, "bunks-4"),
      actionShown(untraced, "sell-power-supplies"),
      actionShown(state, "sell-power-supplies"),
    ]).toEqual([[true, { kind: "closet", level: 4 }, null], null, false, true]);
  });
});
