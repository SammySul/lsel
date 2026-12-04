import { describe, expect, test } from "bun:test";
import { apply } from "./commands.ts";
import { run, squat } from "./fixture.ts";
import { HOME, type NodeId } from "./map.ts";
import { bedCount, fencingRuns, outputBoost, speedOf } from "./rules.ts";
import type { GameState } from "./state.ts";

// seed 7: home has links to Block 1 (gangs) and Blocks 2 to 4 (unclaimed); Block 2 on to Grid 3 (Commons) and Grids 2 and 4 (gangs)
const [BLOCK_1, BLOCK_2, BLOCK_3, GRID_3] = [1, 2, 3, 7] as NodeId[];
if (
  BLOCK_1 === undefined ||
  BLOCK_2 === undefined ||
  BLOCK_3 === undefined ||
  GRID_3 === undefined
) {
  throw new Error("unreachable");
}

describe("cells", () => {
  const withCell = (setup: Partial<GameState> = {}) =>
    squat(
      {},
      {
        revealed: [HOME, BLOCK_2],
        cells: [{ node: BLOCK_2, spec: null, addons: [], stored: 0 }],
        ...setup,
      },
    );

  test("Scrappers give 1 e-waste and 1 runoff every 20 seconds with nobody assigned", () => {
    const state = withCell();
    expect(run(state, 200)).toEqual([]);
    expect(state.items).toEqual({});
    expect(apply(state, { kind: "specialize", node: BLOCK_2, spec: "scrappers" })).toEqual([
      { kind: "cell-changed", node: BLOCK_2 },
    ]);
    run(state, 99);
    expect(state.items).toEqual({});
    run(state, 1);
    expect(state.items).toEqual({ "e-waste": 1, runoff: 1 });
  });

  test("a stash is installed from a kit and adds half again, up to three add-ons", () => {
    const state = withCell({ items: { "stash-kit": 4 } });
    apply(state, { kind: "specialize", node: BLOCK_2, spec: "scrappers" });
    const install = () => apply(state, { kind: "install", node: BLOCK_2, addon: "stash" });
    expect([install().length, outputBoost(state, BLOCK_2)]).toEqual([1, 1.5]);
    run(state, 210);
    expect(state.items).toEqual({ "stash-kit": 3, "e-waste": 3, runoff: 3 });
    expect([install().length, install().length, install(), state.items["stash-kit"]]).toEqual([
      1,
      1,
      [],
      1,
    ]);
  });

  test("a relay adds a quarter to the cells a link away", () => {
    const state = withCell({ items: { "relay-kit": 1 } });
    state.cells.push({ node: GRID_3, spec: null, addons: [], stored: 0 });
    apply(state, { kind: "install", node: GRID_3, addon: "relay" });
    expect([outputBoost(state, BLOCK_2), outputBoost(state, GRID_3)]).toEqual([1.25, 1]);
  });

  test("the first set-up is free and a change costs 200 coin", () => {
    const state = withCell();
    const set = (spec: "scrappers" | "grow-op") =>
      apply(state, { kind: "specialize", node: BLOCK_2, spec });
    expect([set("scrappers").length, set("scrappers"), set("grow-op")]).toEqual([1, [], []]);
    state.items.coin = 250;
    expect([set("grow-op").length, state.items, state.cells[0]?.spec]).toEqual([
      1,
      { coin: 50 },
      "grow-op",
    ]);
  });

  test("a Grow op given up keeps what is planted where beds remain, and refunds what no longer fits", () => {
    const state = withCell({ items: { coin: 200, water: 6 } });
    state.rooms.growroom = 1;
    apply(state, { kind: "specialize", node: BLOCK_2, spec: "grow-op" });
    for (const bed of [0, 2, 3]) apply(state, { kind: "plant", bed, crop: "greens" });
    run(state, 10);
    apply(state, { kind: "specialize", node: BLOCK_2, spec: "scrappers" });
    expect([state.beds, state.items]).toEqual([
      [
        { crop: "greens", progressMs: 2000 },
        { crop: "greens", progressMs: 2000 },
      ],
      { coin: 0, water: 2 },
    ]);
  });

  test("a Grow op adds two beds to a Grow room, and a Stall a route and a trickle of coin", () => {
    const state = withCell({ beds: [null, null] });
    state.rooms.growroom = 1;
    state.rooms["dead-drop"] = 1;
    apply(state, { kind: "specialize", node: BLOCK_2, spec: "grow-op" });
    expect([bedCount(state), state.beds, fencingRuns(state)]).toEqual([
      4,
      [null, null, null, null],
      1,
    ]);
    state.items.coin = 200;
    apply(state, { kind: "specialize", node: BLOCK_2, spec: "stall" });
    run(state, 100);
    expect([bedCount(state), state.beds, fencingRuns(state), state.items]).toEqual([
      2,
      [null, null],
      2,
      { coin: 1 },
    ]);
  });

  test("a Listening post trickles data and makes Recon 10% faster", () => {
    const state = withCell();
    const before = speedOf(state, "ana-petrov", "scan-block");
    apply(state, { kind: "specialize", node: BLOCK_2, spec: "listening-post" });
    run(state, 100);
    const after = Math.round(speedOf(state, "ana-petrov", "scan-block") * 100) / 100;
    expect([before, after, state.items]).toEqual([1.03, 1.13, { data: 1 }]);
  });

  test("a Repair bench rebuilds bots at home half again as fast: 80 seconds from offline, not 120", () => {
    const rebuilt = (spec: "scrappers" | "repair-bench") => {
      const state = withCell({
        cells: [{ node: BLOCK_2, spec, addons: [], stored: 0 }],
        botnets: [
          {
            bots: [
              {
                rig: "board",
                payloads: [],
                defenses: [],
                uptime: 0,
                firewall: 60,
                patchMs: 0,
              },
            ],
            op: null,
          },
        ],
      });
      let ticks = 0;
      while ((state.botnets[0]?.bots[0]?.uptime ?? 0) < 180) {
        run(state, 1);
        ticks++;
      }
      return ticks;
    };
    // 0.45 of uptime a tick adds up a hair short of 180 on the 400th
    expect([rebuilt("scrappers"), rebuilt("repair-bench")]).toEqual([600, 401]);
  });
});
