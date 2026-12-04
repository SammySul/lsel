import { describe, expect, test } from "bun:test";
import { assign, run, squat } from "./fixture.ts";
import { HOME, type NodeId } from "./map.ts";
import { actionShown, bonusChance, fencingRuns, marketOpen } from "./rules.ts";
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

describe("fencing", () => {
  const market = (setup: Partial<GameState> = {}) =>
    squat({ "dead-drop": 1 }, { revealed: [HOME, BLOCK_2, GRID_3], ...setup });

  test("the Commons's market is reachable once one of its nodes is on the map", () => {
    const hidden = squat({ "dead-drop": 1 });
    const state = market();
    expect([
      marketOpen(hidden, "commons"),
      actionShown(hidden, "sell-chips"),
      marketOpen(state, "commons"),
      actionShown(state, "sell-chips"),
      marketOpen(state, "conglomerate"),
    ]).toEqual([false, false, true, true, false]);
  });

  test("a 30 s run sells 10 chips for 40 coin, and a little less each time it is repeated", () => {
    const state = market({ items: { chips: 30 } });
    assign(state, "sell-chips");
    run(state, 146);
    expect([state.items, state.xp]).toEqual([{ chips: 10, coin: 40 }, { fencing: 40 }]);
    run(state, 146);
    expect(state.items).toEqual({ chips: 0, coin: 79 });
    run(state, 145);
    expect([state.items, state.jobs["ana-petrov"]?.phase]).toEqual([
      { chips: 0, coin: 117 },
      "waiting",
    ]);
  });

  test("the price never falls more than 30%, and recovers a step in 5 minutes", () => {
    const state = market({ items: { chips: 10 }, glut: { "sell-chips": 0.3 } });
    assign(state, "sell-chips");
    run(state, 146);
    expect(state.items).toEqual({ chips: 0, coin: 28 });
    const resting = market({ glut: { "sell-chips": 0.03 } });
    run(resting, 1400);
    expect(Object.keys(resting.glut)).toEqual(["sell-chips"]);
    run(resting, 110);
    expect(resting.glut).toEqual({});
  });

  test("tier 2 goods are bought for coin", () => {
    const state = market({ items: { coin: 100 } });
    assign(state, "buy-fiber");
    run(state, 146);
    expect(state.items).toEqual({ coin: 0, fiber: 5 });
  });

  test("a bounty's tokens buy at their faction's market, at one price whatever the rank", () => {
    const at = (commons: number) => {
      const state = market({ items: { "commons-tokens": 1 }, standing: { commons } });
      assign(state, "token-meals");
      run(state, 146);
      return state.items;
    };
    expect([at(-20), at(80)]).toEqual([
      { "commons-tokens": 0, meal: 10 },
      { "commons-tokens": 0, meal: 10 },
    ]);
  });

  test("mastery doubles a sale's coin, and never a purchase: buys cannot be mastered", () => {
    const top = 141_370;
    const selling = market({ items: { chips: 100 }, mastery: { "sell-chips": top } });
    const buying = market({ items: { coin: 1000 }, mastery: { "buy-fiber": top } });
    assign(selling, "sell-chips");
    assign(buying, "buy-fiber");
    run(selling, 1460);
    run(buying, 1460);
    expect([
      bonusChance(selling, "sell-chips"),
      selling.items.coin,
      bonusChance(buying, "buy-fiber"),
      buying.items,
      buying.mastery,
      // ten sales are 351 coin undoubled; seed 7 doubles three of them
    ]).toEqual([0.3, 462, 0, { coin: 0, fiber: 50 }, { "buy-fiber": top }]);
  });

  test("one Dead drop level is one run at a time", () => {
    const state = market({
      crew: ["ana-petrov", "ines-duarte"],
      items: { chips: 30, coin: 100 },
    });
    state.rooms.bunks = 1;
    expect([
      fencingRuns(state),
      assign(state, "sell-chips").length,
      assign(state, "buy-fiber", "ines-duarte"),
    ]).toEqual([1, 1, []]);
  });
});
