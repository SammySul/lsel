import { describe, expect, test } from "bun:test";
import type { DefenseId, PayloadId } from "../content/ops.ts";
import { apply } from "./commands.ts";
import { squat } from "./fixture.ts";
import { HOME, type NodeId } from "./map.ts";
import type { GameState, OpKind } from "./state.ts";
import { tick } from "./tick.ts";

// seed 7: Block 1 is the gangs', with the Pawn shop; Block 2 is unclaimed; Block 4 has the Tollbooth; Grid 2 has Substation 9, Grid 3 is the Commons' and Grid 5 has the Arcade
const [BLOCK_1, BLOCK_2, BLOCK_4] = [1, 2, 4] as [NodeId, NodeId, NodeId];
const [GRID_2, GRID_3, GRID_4, GRID_5] = [6, 7, 8, 9] as [NodeId, NodeId, NodeId, NodeId];
// Corp 2 has the Paywall, Corp 4 is the gangs', Corp 5 has Dead Exchange: three hops each
const [CORP_2, CORP_4, CORP_5] = [12, 14, 15] as [NodeId, NodeId, NodeId];
// State 2 has the Wire room and State 4 Checkpoint, both the gangs': four hops each
const [STATE_2, STATE_4] = [18, 20] as [NodeId, NodeId];
// Deep 1 is the bots', with the Mirror; Deep 3 is the bots'; Deep 6 has Quiet Stacks: five hops each, by State 1, 3 and 5
const [DEEP_1, DEEP_3, DEEP_6] = [23, 25, 28] as [NodeId, NodeId, NodeId];
const RUNS = 40;

/** A payload and a defense, then each rig's second (laptop and up) and third (rack and cluster) payload, and third defense (cluster). */
type Fit = readonly [PayloadId, DefenseId | null, PayloadId?, DefenseId?, PayloadId?, DefenseId?];
type Rig = "board" | "laptop" | "tower" | "rack" | "cluster";

/** A botnet of boards fitted like this, at home, with patches and the Command level its size needs. */
function fitted(
  rolls: number,
  fits: readonly Fit[],
  patches: number,
  rig: Rig = "board",
): GameState {
  const state = squat(
    { uplink: 1 },
    {
      rng: rolls,
      botnets: [{ bots: [], op: null }],
      revealed: [
        HOME,
        BLOCK_1,
        BLOCK_2,
        3 as NodeId,
        BLOCK_4,
        GRID_2,
        GRID_3,
        GRID_4,
        GRID_5,
      ].concat([
        CORP_2,
        CORP_4,
        CORP_5,
        17,
        STATE_2,
        19,
        STATE_4,
        21,
        DEEP_1,
        DEEP_3,
        DEEP_6,
      ] as NodeId[]),
      items: { [rig]: fits.length, burner: 5, patch: patches },
      // Command 10 for a second bot, 25 for a third
      ops: { command: fits.length > 2 ? 5311 : fits.length > 1 ? 816 : 0 },
    },
  );
  fits.forEach(([payload, defense, second, other, third, last], bot) => {
    apply(state, { kind: "add-bot", botnet: 0, rig });
    for (const item of [payload, second, third, defense, other, last]) {
      if (item === undefined || item === null) continue;
      state.items[item] = (state.items[item] ?? 0) + 1;
      apply(state, { kind: "fit", botnet: 0, bot, item });
    }
  });
  return state;
}

/** One op played out, for up to 30 minutes: whether it was won, and the groups beaten. */
function play(state: GameState, op: OpKind, node: NodeId) {
  apply(state, { kind: "launch", botnet: 0, op, node });
  let won = false;
  let groups = 0;
  for (let i = 0; i < 9000 && state.botnets[0]?.op !== null; i++) {
    for (const event of tick(state)) {
      if (event.kind === "group-beaten") groups++;
      if (event.kind === "node-claimed" || event.kind === "vault-cleared") won = true;
    }
  }
  return { won, groups };
}

/** How many of 40 games, each rolling differently, win the op. The counts are exact: a change to the numbers shows as its new count. */
const wins = (
  fits: readonly Fit[],
  patches: number,
  op: OpKind,
  node: NodeId,
  rig: Rig = "board",
) =>
  Array.from({ length: RUNS }, (_, run) =>
    play(fitted(1000 + run * 7919, fits, patches, rig), op, node),
  ).filter((game) => game.won).length;

describe("the first tier's fights", () => {
  test("a lone board without a defense sweeps 1 to 12 groups before it is knocked offline", () => {
    const games = Array.from({ length: RUNS }, (_, run) =>
      play(fitted(1000 + run * 7919, [["spam-run", null]], 0), "sweep", BLOCK_2),
    );
    const groups = games.map((game) => game.groups);
    expect([Math.min(...groups), Math.max(...groups)]).toEqual([1, 12]);
  });

  test("a garrison wants two boards: one takes Block 1 in under half its tries, two fitted for it in all", () => {
    expect([
      wins([["stack-smash", "proxy-chain"]], 5, "garrison", BLOCK_1),
      wins(
        [
          ["spam-run", "lockdown"],
          ["fuzzer", "proxy-chain"],
        ],
        5,
        "garrison",
        BLOCK_1,
      ),
    ]).toEqual([18, 40]);
  });

  test("the Pawn shop is closed to one board, and to two with the wrong payload four times in five", () => {
    const lures: Fit[] = [
      ["spam-run", "lockdown"],
      ["spear-phish", "lockdown"],
    ];
    const floods: Fit[] = [
      ["ping-flood", "lockdown"],
      ["ping-flood", "lockdown"],
    ];
    expect([
      wins([["spam-run", "lockdown"]], 5, "vault", BLOCK_1),
      wins(lures, 5, "vault", BLOCK_1),
      wins(floods, 5, "vault", BLOCK_1),
    ]).toEqual([1, 40, 8]);
  });

  test("the Tollbooth is the harder vault: two boards fitted for it win about half their tries", () => {
    expect(
      wins(
        [
          ["fuzzer", "proxy-chain"],
          ["stack-smash", "proxy-chain"],
        ],
        5,
        "vault",
        BLOCK_4,
      ),
    ).toBe(19);
  });
});

describe("the second tier's fights", () => {
  // the first tier's unique pieces, and its best gear, on boards: the rigs there are
  const flooders: Fit[] = [
    ["ping-flood", "toll-tag"],
    ["syn-flood", "lockdown"],
    ["brokers-ledger", "lockdown"],
  ];
  const lurers: Fit[] = [
    ["brokers-ledger", "toll-tag"],
    ["spear-phish", "lockdown"],
    ["spam-run", "lockdown"],
  ];

  test("a gang's tier 2 garrison wants three boards, which take it nearly every time", () => {
    expect([
      wins(flooders.slice(0, 2), 10, "garrison", GRID_2),
      wins(flooders, 10, "garrison", GRID_2),
    ]).toEqual([0, 39]);
  });

  test("Substation 9 and the Arcade want three boards fitted for them, and still lose about half the time", () => {
    expect([
      wins(flooders.slice(0, 2), 10, "vault", GRID_2),
      wins(flooders, 10, "vault", GRID_2),
      wins(lurers.slice(0, 2), 10, "vault", GRID_5),
      wins(lurers, 10, "vault", GRID_5),
    ]).toEqual([0, 18, 2, 15]);
  });

  test("two laptops, a second payload each, take Substation 9 more often than three boards", () => {
    const laptops: Fit[] = [
      ["syn-flood", "toll-tag", "ping-flood"],
      ["brokers-ledger", "lockdown", "syn-flood"],
    ];
    expect(wins(laptops, 10, "vault", GRID_2, "laptop")).toBe(38);
  });

  test("the Commons' own forces hold Grid 3 harder than a gang: three boards take it 25 times in 40, two laptops 33, three always", () => {
    const mixed: Fit[] = [
      ["syn-flood", "toll-tag"],
      ["brokers-ledger", "lockdown"],
      ["stack-smash", "lockdown"],
    ];
    const laptops: Fit[] = [
      ["syn-flood", "toll-tag", "stack-smash"],
      ["brokers-ledger", "lockdown", "stack-smash"],
    ];
    expect([
      wins(mixed.slice(0, 2), 10, "garrison", GRID_3),
      wins(mixed, 10, "garrison", GRID_3),
      wins(laptops, 10, "garrison", GRID_3, "laptop"),
      wins(
        [...laptops, ["syn-flood", "lockdown", "spear-phish"]],
        10,
        "garrison",
        GRID_3,
        "laptop",
      ),
    ]).toEqual([0, 25, 33, 40]);
  });
});

describe("the third tier's fights", () => {
  // tier 2's unique pieces and the first tier's best, two of each a tower; a laptop carries the first defense only
  const paywall: Fit[] = [
    ["stack-smash", "packet-filter", "stack-smash", "toll-tag"],
    ["stack-smash", "packet-filter", "line-surge", "lockdown"],
  ];
  const exchange: Fit[] = [
    ["line-surge", "proxy-chain", "syn-flood", "toll-tag"],
    ["syn-flood", "token-box", "ping-flood", "lockdown"],
  ];
  const garrison: Fit[] = [
    ["line-surge", "toll-tag", "brokers-ledger", "packet-filter"],
    ["syn-flood", "lockdown", "spear-phish", "packet-filter"],
    ["stack-smash", "token-box", "spear-phish", "lockdown"],
  ];
  const laptops = (fits: Fit[]) =>
    fits.map(
      ([payload, defense, second]): Fit =>
        second === undefined ? [payload, defense] : [payload, defense, second],
    );

  test("a gang's tier 3 garrison wants two or three towers: one never takes it, two take it in under half their tries, three always", () => {
    expect([
      wins(garrison.slice(0, 1), 15, "garrison", CORP_4, "tower"),
      wins(garrison.slice(0, 2), 15, "garrison", CORP_4, "tower"),
      wins(garrison, 15, "garrison", CORP_4, "tower"),
    ]).toEqual([0, 17, 40]);
  });

  test("the Paywall and Dead Exchange: two towers fitted for them win about half their tries, two laptops never", () => {
    expect([
      wins(paywall, 15, "vault", CORP_2, "tower"),
      wins(laptops(paywall), 15, "vault", CORP_2, "laptop"),
      wins(exchange, 15, "vault", CORP_5, "tower"),
      wins(laptops(exchange), 15, "vault", CORP_5, "laptop"),
    ]).toEqual([18, 0, 19, 0]);
  });

  test("three laptops, the Command a third bot needs, still win less often than two towers", () => {
    expect([
      wins(laptops([...paywall, garrison[2] as Fit]), 15, "vault", CORP_2, "laptop"),
      wins(laptops([...exchange, garrison[0] as Fit]), 15, "vault", CORP_5, "laptop"),
    ]).toEqual([5, 15]);
  });
});

describe("the fourth tier's fights", () => {
  // tier 3's unique pieces and the earlier tiers' best, three payloads a rack; a tower carries the first two
  const checkpoint: Fit[] = [
    ["zero-click", "mirror-rack", "stack-smash", "packet-filter", "line-surge"],
    ["stack-smash", "packet-filter", "stack-smash", "toll-tag", "brokers-ledger"],
  ];
  const wireRoom: Fit[] = [
    ["brokers-ledger", "toll-tag", "spear-phish", "lockdown", "line-surge"],
    ["spear-phish", "lockdown", "spear-phish", "packet-filter", "zero-click"],
  ];
  const garrison: Fit[] = [
    ["line-surge", "mirror-rack", "brokers-ledger", "packet-filter", "zero-click"],
    ["syn-flood", "toll-tag", "spear-phish", "lockdown", "stack-smash"],
    ["stack-smash", "token-box", "spear-phish", "lockdown", "syn-flood"],
  ];
  const towers = (fits: Fit[]) =>
    fits.map(([payload, defense, second, other]): Fit => {
      if (second === undefined) return [payload, defense];
      return other === undefined ? [payload, defense, second] : [payload, defense, second, other];
    });

  test("a gang's tier 4 garrison wants two or three racks: one never takes it, two in under half their tries, three always; two towers never", () => {
    expect([
      wins(garrison.slice(0, 1), 20, "garrison", STATE_4, "rack"),
      wins(garrison.slice(0, 2), 20, "garrison", STATE_4, "rack"),
      wins(garrison, 20, "garrison", STATE_4, "rack"),
      wins(towers(garrison.slice(0, 2)), 20, "garrison", STATE_4, "tower"),
    ]).toEqual([0, 17, 40, 0]);
  });

  test("Checkpoint and the Wire room: two racks fitted for them win about half their tries, two towers never", () => {
    expect([
      wins(checkpoint, 20, "vault", STATE_4, "rack"),
      wins(towers(checkpoint), 20, "vault", STATE_4, "tower"),
      wins(wireRoom, 20, "vault", STATE_2, "rack"),
      wins(towers(wireRoom), 20, "vault", STATE_2, "tower"),
    ]).toEqual([20, 0, 22, 0]);
  });

  test("three towers, the Command a third bot needs, win a vault of tier 4 rarely", () => {
    expect([
      wins(towers([...checkpoint, garrison[2] as Fit]), 20, "vault", STATE_4, "tower"),
      wins(towers([...wireRoom, garrison[0] as Fit]), 20, "vault", STATE_2, "tower"),
    ]).toEqual([0, 5]);
  });
});

describe("the fifth tier's fights", () => {
  // tier 3's unique pieces and the first tier's best, three of each a cluster; a tower carries the first two
  const stacks: Fit[] = [
    ["brokers-ledger", "toll-tag", "spear-phish", "lockdown", "zero-click", "packet-filter"],
    ["spear-phish", "lockdown", "spear-phish", "mirror-rack", "stack-smash", "packet-filter"],
  ];
  const mirror: Fit[] = [
    ["zero-click", "mirror-rack", "stack-smash", "packet-filter", "stack-smash", "lockdown"],
    ["stack-smash", "packet-filter", "stack-smash", "toll-tag", "line-surge", "lockdown"],
  ];
  const garrison: Fit[] = [
    ["brokers-ledger", "toll-tag", "spear-phish", "lockdown", "line-surge", "packet-filter"],
    ["zero-click", "mirror-rack", "stack-smash", "packet-filter", "syn-flood", "lockdown"],
    ["spear-phish", "token-box", "stack-smash", "lockdown", "syn-flood", "packet-filter"],
  ];
  const towers = (fits: Fit[]) =>
    fits.map(
      ([payload, defense, second, other]): Fit =>
        second === undefined || other === undefined
          ? [payload, defense]
          : [payload, defense, second, other],
    );

  test("a rogue bot garrison wants two or three clusters: one never takes it, two in about a third of their tries, three always, three towers never", () => {
    expect([
      wins(garrison.slice(0, 1), 20, "garrison", DEEP_3, "cluster"),
      wins(garrison.slice(0, 2), 20, "garrison", DEEP_3, "cluster"),
      wins(garrison, 20, "garrison", DEEP_3, "cluster"),
      wins(towers(garrison), 20, "garrison", DEEP_3, "tower"),
    ]).toEqual([0, 14, 40, 0]);
  });

  test("Quiet Stacks and the Mirror: two clusters fitted for them win about half their tries, two towers never", () => {
    expect([
      wins(stacks, 20, "vault", DEEP_6, "cluster"),
      wins(towers(stacks), 20, "vault", DEEP_6, "tower"),
      wins(mirror, 20, "vault", DEEP_1, "cluster"),
      wins(towers(mirror), 20, "vault", DEEP_1, "tower"),
    ]).toEqual([20, 0, 22, 0]);
  });

  test("three towers, with the Command a third bot needs, still never clear either", () => {
    expect([
      wins(towers([...stacks, garrison[2] as Fit]), 20, "vault", DEEP_6, "tower"),
      wins(towers([...mirror, garrison[1] as Fit]), 20, "vault", DEEP_1, "tower"),
    ]).toEqual([0, 0]);
  });
});
