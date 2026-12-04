import { describe, expect, test } from "bun:test";
import { apply } from "./commands.ts";
import { ana, run, squat } from "./fixture.ts";
import { LEVELS } from "./levels.ts";
import { HOME, type NodeId } from "./map.ts";
import { actionLock, poolCap } from "./rules.ts";
import type { GameState } from "./state.ts";

// seed 7: Block 2 leads on to Grid 2, held by gangs; Dead 1 is on the dead net
const [BLOCK_2, GRID_2, DEAD_1] = [2, 6, 29] as [NodeId, NodeId, NodeId];
const GRID_CELL = { node: GRID_2, spec: null, addons: [], stored: 0 };
const at = (level: number) => LEVELS.toReachNext(level - 1) ?? 0;

/** The grid traced, with these department levels, and a grid node of yours unless `access` is false. */
const grid = (xp: GameState["xp"], access = true, items: GameState["items"] = {}) =>
  squat(
    { "faraday-cage": 1, growroom: 1 },
    {
      xp,
      items,
      beds: [null, null],
      revealed: [HOME, BLOCK_2, GRID_2],
      cells: access ? [GRID_CELL] : [],
    },
  );

describe("lifted goods", () => {
  test("tablets are lifted at Lifting 15 with access to the grid, and 2 wipe into 3 burners", () => {
    const locks = [
      grid({ lifting: at(14) }),
      grid({ lifting: at(15) }, false),
      grid({ lifting: at(15) }),
    ].map((state) => actionLock(state, "lift-tablets"));
    const state = grid({ lifting: at(15), cleaning: at(16) });
    apply(state, ana("lift-tablets"));
    run(state, 60);
    const lifted = { ...state.items };
    apply(state, ana("tablet-burners"));
    run(state, 30);
    expect([locks, lifted, state.items, poolCap("lifting")]).toEqual([
      [{ kind: "level", level: 15 }, { kind: "access", tier: 2 }, null],
      { tablets: 2 },
      { tablets: 0, burner: 3 },
      424_110,
    ]);
  });

  test("bot cores are lifted from a dead node of yours, and 2 wipe into 20 burners", () => {
    const state = squat(
      { "faraday-cage": 1 },
      { xp: { lifting: at(75), cleaning: at(76) }, cells: [{ ...GRID_CELL, node: DEAD_1 }] },
    );
    apply(state, ana("lift-bot-cores"));
    // 14 s at Ana's 206 ms a tick is 68 ticks a lift
    run(state, 2 * 68);
    const lifted = { ...state.items };
    apply(state, ana("core-burners"));
    run(state, 68);
    expect([lifted, state.items]).toEqual([{ "bot-cores": 2 }, { "bot-cores": 0, burner: 20 }]);
  });
});

describe("crops", () => {
  test("beans are planted at Hydroponics 15 with access to the grid, for 3 water", () => {
    const plant = (state: GameState) => apply(state, { kind: "plant", bed: 0, crop: "beans" });
    const water = { water: 3 };
    const refused = [
      grid({ hydroponics: at(14) }, true, water),
      grid({ hydroponics: at(15) }, false, water),
    ].map(plant);
    const state = grid({ hydroponics: at(15) }, true, water);
    expect([refused, plant(state), state.items, state.beds]).toEqual([
      [[], []],
      [{ kind: "planted", bed: 0, crop: "beans" }],
      { water: 0 },
      [{ crop: "beans", progressMs: 0 }, null],
    ]);
  });

  test("beans grow 4 in 10 minutes, and 2 of them and a water cook into a hearty meal", () => {
    const state = grid({ hydroponics: at(15) }, true, { water: 1 });
    state.beds = [{ crop: "beans", progressMs: 0 }, null];
    run(state, 2999);
    const growing = { ...state.items };
    run(state, 1);
    const harvest = { ...state.items };
    apply(state, ana("hearty-meals"));
    run(state, 30);
    expect([growing, harvest, state.items]).toEqual([
      { water: 1 },
      { water: 1, beans: 4 },
      { water: 0, beans: 2, "hearty-meal": 1 },
    ]);
  });
});

describe("better meals", () => {
  test("the best one in the lockers is eaten first, and keeps its eater fed for longer", () => {
    const state = squat(
      { lockers: 5 },
      { items: { meal: 1, "hearty-meal": 1, feast: 1 } },
      "ewaste-dump",
    );
    run(state, 1);
    const feast = [state.items.feast, state.fed["ana-petrov"]];
    run(state, 107_999);
    run(state, 1);
    const hearty = [state.items["hearty-meal"], state.fed["ana-petrov"]];
    run(state, 36_000);
    expect([feast, hearty, state.items.meal, state.fed]).toEqual([
      [0, 107_999],
      [0, 35_999],
      0,
      { "ana-petrov": 17_999 },
    ]);
  });
});
