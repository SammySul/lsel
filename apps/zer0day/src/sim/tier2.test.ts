import { describe, expect, test } from "bun:test";
import { apply } from "./commands.ts";
import { run, squat } from "./fixture.ts";
import { LEVELS } from "./levels.ts";
import { HOME, type NodeId } from "./map.ts";
import { actionLock } from "./rules.ts";
import type { GameState } from "./state.ts";

// seed 7: Block 2 leads on to Grid 2 (gangs) and Grid 3 (the Commons)
const [BLOCK_2, GRID_2, GRID_3] = [2, 6, 7] as [NodeId, NodeId, NodeId];

/** Scavenging at level 18, with the grid traced and this setup. */
const scavenger = (setup: Partial<GameState> = {}) =>
  squat(
    {},
    {
      xp: { scavenging: LEVELS.toReachNext(17) ?? 0 },
      revealed: [HOME, BLOCK_2, GRID_2, GRID_3],
      ...setup,
    },
  );

describe("the grid's resources", () => {
  test("need a node of yours there, or a faction there that trusts you", () => {
    const locks = [
      scavenger(),
      scavenger({ standing: { commons: 24 } }),
      scavenger({ standing: { commons: 25 } }),
      scavenger({ cells: [{ node: GRID_2, spec: null, addons: [], stored: 0 }] }),
      scavenger({ standing: { commons: 80 }, wars: ["commons"] }),
    ].map((state) => actionLock(state, "cable-ends"));
    const shut = { kind: "access", tier: 2 } as const;
    expect(locks).toEqual([shut, shut, null, null, shut]);
  });

  test("are scavenged and cleaned into the fiber and drives that rooms of level II take", () => {
    const state = scavenger({ cells: [{ node: GRID_2, spec: null, addons: [], stored: 0 }] });
    apply(state, { kind: "assign", crew: "ana-petrov", action: "cable-ends" });
    run(state, 60);
    state.xp.cleaning = LEVELS.toReachNext(14) ?? 0;
    apply(state, { kind: "assign", crew: "ana-petrov", action: "fiber" });
    run(state, 30);
    expect(state.items).toEqual({ "cable-ends": 0, fiber: 1 });
  });

  test("Scrappers on a grid node give its scrap: cable ends and dead disks", () => {
    const state = scavenger({
      cells: [{ node: GRID_2, spec: "scrappers", addons: [], stored: 0 }],
    });
    run(state, 100);
    expect(state.items).toEqual({ "cable-ends": 1, "dead-disks": 1 });
  });
});
