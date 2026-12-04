import { describe, expect, test } from "bun:test";
import type { DefenseId, PayloadId } from "../content/ops.ts";
import { apply } from "./commands.ts";
import { squat } from "./fixture.ts";
import { mapOf, type NodeId } from "./map.ts";
import type { GameState, OpKind } from "./state.ts";
import { tick } from "./tick.ts";

// seed 7: Dead 1 is a rogue bot node, Dead 3 has the Swarm, and Root is the map's last node, seven hops out
const [DEAD_1, DEAD_3, ROOT] = [29, 31, 35] as [NodeId, NodeId, NodeId];
const RUNS = 40;
const PATCHES = 25;

/** A mainframe's three payloads and three defenses. */
type Fit = { readonly payloads: readonly PayloadId[]; readonly defenses: readonly DefenseId[] };

/** A botnet of mainframes fitted like this, at home, with every node traced and the Command its size needs. */
function fitted(rolls: number, fits: readonly Fit[]): GameState {
  const state = squat(
    { uplink: 1 },
    {
      rng: rolls,
      botnets: [{ bots: [], op: null }],
      revealed: mapOf(7).nodes.map((node) => node.id),
      items: { mainframe: fits.length, burner: 7, patch: PATCHES },
      // Command 10 for a second bot, 25 for a third
      ops: { command: fits.length > 2 ? 5311 : fits.length > 1 ? 816 : 0 },
    },
  );
  fits.forEach(({ payloads, defenses }, bot) => {
    apply(state, { kind: "add-bot", botnet: 0, rig: "mainframe" });
    for (const item of [...payloads, ...defenses]) {
      state.items[item] = (state.items[item] ?? 0) + 1;
      apply(state, { kind: "fit", botnet: 0, bot, item });
    }
  });
  return state;
}

/** Whether one op, played out for up to 30 minutes, is won. */
function won(state: GameState, op: OpKind, node: NodeId): boolean {
  apply(state, { kind: "launch", botnet: 0, op, node });
  for (let i = 0; i < 9000 && state.botnets[0]?.op !== null; i++) {
    for (const event of tick(state)) {
      if (event.kind === "node-claimed" || event.kind === "vault-cleared") return true;
    }
  }
  return false;
}

/** How many of 40 games, each rolling differently, win the op. */
const wins = (fits: readonly Fit[], op: OpKind, node: NodeId) =>
  Array.from({ length: RUNS }, (_, run) => won(fitted(1000 + run * 7919, fits), op, node)).filter(
    Boolean,
  ).length;

describe("the sixth tier's fights", () => {
  // the first tier's gear and the unique pieces of tiers 1 to 3, one of each
  const garrison: Fit[] = [
    {
      payloads: ["spear-phish", "syn-flood", "stack-smash"],
      defenses: ["toll-tag", "packet-filter", "packet-filter"],
    },
    {
      payloads: ["spear-phish", "syn-flood", "stack-smash"],
      defenses: ["lockdown", "packet-filter", "packet-filter"],
    },
    {
      payloads: ["spear-phish", "syn-flood", "stack-smash"],
      defenses: ["lockdown", "packet-filter", "proxy-chain"],
    },
  ];
  const swarm: Fit[] = [
    {
      payloads: ["spear-phish", "brokers-ledger", "spear-phish"],
      defenses: ["toll-tag", "lockdown", "packet-filter"],
    },
    {
      payloads: ["spear-phish", "spam-run", "stack-smash"],
      defenses: ["lockdown", "packet-filter", "packet-filter"],
    },
  ];
  // the Swarm's call along, and the first bot leaning on its firewall against Root process's exploits
  const root: Fit[] = [
    {
      payloads: ["zero-click", "stack-smash", "swarm-call"],
      defenses: ["mirror-rack", "toll-tag", "packet-filter"],
    },
    {
      payloads: ["stack-smash", "syn-flood", "line-surge"],
      defenses: ["packet-filter", "lockdown", "packet-filter"],
    },
    {
      payloads: ["stack-smash", "spear-phish", "brokers-ledger"],
      defenses: ["packet-filter", "token-box", "lockdown"],
    },
  ];

  test("a rogue bot garrison wants two or three mainframes: one never takes it, two about half the time, three always", () => {
    expect([
      wins(garrison.slice(0, 1), "garrison", DEAD_1),
      wins(garrison.slice(0, 2), "garrison", DEAD_1),
      wins(garrison, "garrison", DEAD_1),
    ]).toEqual([0, 19, 40]);
  });

  test("two mainframes fitted for the Swarm win about half their tries", () => {
    expect(wins(swarm, "vault", DEAD_3)).toBe(19);
  });

  test("Root, the hardest fight: three mainframes win about a third of their tries, two almost never", () => {
    expect([wins(root.slice(0, 2), "vault", ROOT), wins(root, "vault", ROOT)]).toEqual([2, 12]);
  });
});
