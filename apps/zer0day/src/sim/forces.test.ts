import { describe, expect, test } from "bun:test";
import { hostilesAt, opsAt, wavesOf } from "./botnets.ts";
import { squat } from "./fixture.ts";
import { HOME, type NodeId } from "./map.ts";
import { raidWarning } from "./raids.ts";
import type { GameState } from "./state.ts";
import { tick } from "./tick.ts";

// seed 7: Block 2 borders the gangs' Grid 2 and the Commons' Grid 3; Corp 2 is the Conglomerate's, State 1 the Bureau's, Deep 1 the rogue bots' and Deep 2 the Archivists'
const [BLOCK_2, GRID_2, GRID_3] = [2, 6, 7] as [NodeId, NodeId, NodeId];
const [CORP_2, STATE_1, DEEP_1, DEEP_2] = [12, 17, 23, 24] as [NodeId, NodeId, NodeId, NodeId];

/** A cell on Block 2, with Grid 2 and Grid 3 traced past it. */
const cell = (setup: Partial<GameState> = {}) =>
  squat(
    {},
    {
      revealed: [HOME, BLOCK_2, GRID_2, GRID_3],
      cells: [{ node: BLOCK_2, spec: "scrappers", addons: [], stored: 0 }],
      ...setup,
    },
  );

describe("faction forces", () => {
  test("hold a faction's nodes with their own forces, beside the rogue bots of the same tier", () => {
    const state = squat({}, { revealed: [HOME, GRID_3, CORP_2, STATE_1, DEEP_1, DEEP_2] });
    const garrison = (node: NodeId) => hostilesAt(state, "garrison", node);
    expect([
      opsAt(state, DEEP_2),
      opsAt(state, DEEP_1),
      garrison(GRID_3),
      garrison(CORP_2),
      garrison(STATE_1),
    ]).toEqual([
      ["garrison"],
      ["sweep", "garrison", "vault"],
      ["mesh-runner", "repeater", "warden"],
      ["auditor", "gatekeeper", "contractor"],
      ["field-agent", "wiretap", "response-team"],
    ]);
  });

  test("raid for a faction at war, before a gang of the same tier", () => {
    const raid = { node: BLOCK_2, tier: 2 };
    const waves = (wars: GameState["wars"]) =>
      wavesOf(cell({ wars, raid }), { kind: "raid", node: BLOCK_2 });
    expect([waves([]), waves(["commons"])]).toEqual([
      [
        ["dealer", "jammer"],
        ["jammer", "enforcer"],
      ],
      [
        ["mesh-runner", "repeater"],
        ["repeater", "warden"],
      ],
    ]);
  });
});

describe("raid warnings", () => {
  const post = (setup: Partial<GameState>) =>
    cell({
      cells: [
        { node: BLOCK_2, spec: "scrappers", addons: [], stored: 0 },
        { node: 3 as NodeId, spec: "listening-post", addons: [], stored: 0 },
      ],
      ...setup,
    });

  test("a Listening post hears the next raid roll under 2 minutes out, for the cells next to a raider", () => {
    expect([
      raidWarning(post({ raidMs: 120_000 })),
      raidWarning(post({ raidMs: 120_200 })),
      raidWarning(cell({ raidMs: 120_000 })),
      raidWarning(post({ raidMs: 60_000, raid: { node: BLOCK_2, tier: 2 } })),
    ]).toEqual([[BLOCK_2], [], [], []]);
  });

  test("sound once, as the roll comes within 2 minutes in open play", () => {
    const kinds = (state: GameState, live: boolean) =>
      [tick(state, live), tick(state, live)].map((events) => events.map((e) => e.kind));
    expect([
      kinds(post({ raidMs: 120_200 }), true),
      kinds(post({ raidMs: 120_200 }), false),
      kinds(cell({ raidMs: 120_200 }), true),
    ]).toEqual([
      [["raid-coming"], []],
      [[], []],
      [[], []],
    ]);
    expect(tick(post({ raidMs: 120_200 }), true)).toEqual([
      { kind: "raid-coming", nodes: [BLOCK_2] },
    ]);
  });
});
