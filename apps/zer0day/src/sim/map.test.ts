import { describe, expect, test } from "bun:test";
import { apply } from "./commands.ts";
import { assign, run, squat } from "./fixture.ts";
import { generateMap, HOME, mapOf, type NodeId } from "./map.ts";
import { actionLock, claimable, ownedNodes, ownerOf, traceTarget } from "./rules.ts";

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

describe("the map", () => {
  test("has the 36 nodes of the spec's table, whoever the seed gives them to", () => {
    const count = (seed: number) => {
      const holders: Record<string, number> = {};
      for (const { holder } of generateMap(seed).nodes)
        holders[holder] = (holders[holder] ?? 0) + 1;
      return holders;
    };
    const table = {
      you: 1,
      none: 3,
      gangs: 7,
      commons: 4,
      conglomerate: 4,
      bureau: 4,
      archivists: 4,
      bots: 9,
    };
    expect([count(7), count(8), count(123_456)]).toEqual([table, table, table]);
  });

  test("can be reached from home, all of it, on any seed", () => {
    const reached = (seed: number) => {
      const { nodes } = generateMap(seed);
      const seen = new Set<number>([HOME]);
      const queue: number[] = [HOME];
      for (let at = queue.pop(); at !== undefined; at = queue.pop()) {
        for (const link of nodes[at]?.links ?? []) {
          if (!seen.has(link)) {
            seen.add(link);
            queue.push(link);
          }
        }
      }
      return seen.size;
    };
    expect([7, 8, 9, 10, 123_456].map(reached)).toEqual([36, 36, 36, 36, 36]);
  });

  test("is the same for the same seed and different for another", () => {
    const names = (seed: number) =>
      generateMap(seed)
        .nodes.slice(0, 6)
        .map((s) => `${s.name}: ${s.holder}`);
    expect([names(7), generateMap(7), names(8)[1]]).toEqual([
      [
        "Home: you",
        "Block 1: gangs",
        "Block 2: none",
        "Block 3: none",
        "Block 4: none",
        "Grid 1: commons",
      ],
      generateMap(7),
      "Block 1: none",
    ]);
    expect(mapOf(7).nodes[BLOCK_2]?.links.map(Number)).toEqual([0, 6, 7, 8]);
  });
});

describe("tracing", () => {
  test("puts the nodes a link from yours on the map, lowest number first, then has nothing left", () => {
    const state = squat({ antenna: 1 }, { xp: { recon: 60 } });
    expect([traceTarget(state), assign(state, "trace").length]).toEqual([BLOCK_1, 1]);
    expect(run(state, 582)).toEqual([]);
    expect(run(state, 1)).toEqual([
      { kind: "node-revealed", node: BLOCK_1 },
      { kind: "action-done", crew: "ana-petrov", action: "trace" },
    ]);
    run(state, 583 * 3 + 5);
    expect([
      state.revealed.map(Number),
      state.xp,
      state.jobs["ana-petrov"]?.phase,
      traceTarget(state),
      actionLock(state, "trace"),
    ]).toEqual([[0, 1, 2, 3, 4], { recon: 300 }, "waiting", undefined, { kind: "traced" }]);
  });

  test("opens at Recon level 2", () => {
    const state = squat({ antenna: 1 });
    expect([actionLock(state, "trace"), assign(state, "trace")]).toEqual([
      { kind: "level", level: 2 },
      [],
    ]);
  });
});

describe("claiming", () => {
  test("an implant takes an unclaimed node on the map that borders yours, and starts a cell there", () => {
    const state = squat({}, { revealed: [HOME, BLOCK_1, BLOCK_2], items: { implant: 1 } });
    const claim = (node: NodeId) => apply(state, { kind: "claim", node });
    expect([
      claimable(state, BLOCK_1),
      claimable(state, BLOCK_2),
      claimable(state, BLOCK_3),
      claim(BLOCK_1),
      claim(BLOCK_3),
      claim(BLOCK_2),
      claim(BLOCK_2),
    ]).toEqual([false, true, false, [], [], [{ kind: "node-claimed", node: BLOCK_2 }], []]);
    expect([ownedNodes(state), state.cells, state.items, ownerOf(state, BLOCK_2)]).toEqual([
      [HOME, BLOCK_2],
      [{ node: BLOCK_2, spec: null, addons: [], stored: 0 }],
      { implant: 0 },
      "you",
    ]);
  });

  test("without an implant nothing is taken, and a new node lets the next network be traced", () => {
    const state = squat({}, { revealed: [HOME, BLOCK_1, BLOCK_2, BLOCK_3, 4 as NodeId] });
    expect([apply(state, { kind: "claim", node: BLOCK_2 }), traceTarget(state)]).toEqual([
      [],
      undefined,
    ]);
    state.cells.push({ node: BLOCK_2, spec: null, addons: [], stored: 0 });
    expect(traceTarget(state)).toBe(6 as NodeId);
  });
});
