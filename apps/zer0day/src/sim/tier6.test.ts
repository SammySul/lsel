import { describe, expect, test } from "bun:test";
import { assign, run, squat } from "./fixture.ts";
import { LEVELS } from "./levels.ts";
import type { NodeId } from "./map.ts";
import { actionLock } from "./rules.ts";
import type { GameState } from "./state.ts";

// seed 7: Deep 1 (rogue bots) and Deep 2 (the Archivists) lead on to Dead 1 and Dead 2; Root is past them
const [DEEP_1, DEEP_2, DEAD_1, ROOT] = [23, 24, 29, 35] as [NodeId, NodeId, NodeId, NodeId];

const cell = (node: NodeId) => ({ node, spec: null, addons: [], stored: 0 });

/** Scavenging at level 75, with this setup. */
const scavenger = (setup: Partial<GameState> = {}, rooms: GameState["rooms"] = {}) =>
  squat(rooms, { xp: { scavenging: LEVELS.toReachNext(74) ?? 0 }, ...setup });

describe("the dead net's resources", () => {
  test("need a dead node of yours: no faction holds one, and a deep node is not enough", () => {
    const locks = [
      scavenger(),
      scavenger({ cells: [cell(DEEP_1)] }),
      scavenger({ cells: [cell(DEEP_2)], standing: { archivists: 80 } }),
      scavenger({ cells: [cell(DEAD_1)] }),
      scavenger({ cells: [cell(ROOT)] }),
    ].map((state) => actionLock(state, "bot-shells"));
    const shut = { kind: "access", tier: 6 } as const;
    const builder = scavenger({ xp: { hardware: LEVELS.toReachNext(74) ?? 0 } }, { workbench: 1 });
    expect([locks, actionLock(builder, "core-arrays")]).toEqual([
      [shut, shut, shut, null, null],
      null,
    ]);
  });

  test("bot shells are cleaned into bot alloy and wiped cores, and those make a core array", () => {
    const state = scavenger({ cells: [cell(DEAD_1)], items: { water: 1 } }, { workbench: 1 });
    assign(state, "bot-shells");
    // 14 s at Ana's 206 ms a tick is 68 ticks a haul
    run(state, 6 * 68);
    const scavenged = state.items["bot-shells"];
    state.xp.cleaning = LEVELS.toReachNext(76) ?? 0;
    assign(state, "bot-alloy");
    run(state, 2 * 68);
    assign(state, "wiped-cores");
    run(state, 68);
    const cleaned = { ...state.items };
    state.xp.hardware = LEVELS.toReachNext(74) ?? 0;
    assign(state, "core-arrays");
    run(state, 78);
    expect([scavenged, cleaned, state.items]).toEqual([
      6,
      { "bot-shells": 0, water: 0, "bot-alloy": 2, "wiped-cores": 1 },
      { "bot-shells": 0, water: 0, "bot-alloy": 0, "wiped-cores": 0, "core-arrays": 1 },
    ]);
  });

  test("Scrappers on a dead node give bot shells", () => {
    const state = scavenger({ cells: [{ ...cell(DEAD_1), spec: "scrappers" }] });
    run(state, 100);
    expect(state.items).toEqual({ "bot-shells": 1 });
  });
});
