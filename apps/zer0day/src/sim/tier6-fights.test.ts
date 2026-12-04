import { describe, expect, test } from "bun:test";
import { botStats, hostilesAt, opsAt, vaultAt } from "./botnets.ts";
import { apply } from "./commands.ts";
import { squat } from "./fixture.ts";
import { HOME, mapOf, type NodeId, nodeOf } from "./map.ts";
import { tick } from "./tick.ts";

// seed 7: Dead 1 is a rogue bot node, Dead 3 has the Swarm, Root (the last node) has Root
const [DEAD_1, DEAD_3, ROOT] = [29, 31, 35] as [NodeId, NodeId, NodeId];

describe("tier 6", () => {
  test("a mainframe carries three payloads and three defenses", () => {
    const state = squat(
      { uplink: 1 },
      {
        botnets: [{ bots: [], op: null }],
        items: { mainframe: 1, fuzzer: 4, "packet-filter": 2, lockdown: 1, "proxy-chain": 1 },
      },
    );
    apply(state, { kind: "add-bot", botnet: 0, rig: "mainframe" });
    for (const item of ["fuzzer", "fuzzer", "fuzzer", "fuzzer"] as const) {
      apply(state, { kind: "fit", botnet: 0, bot: 0, item });
    }
    for (const item of ["packet-filter", "lockdown", "proxy-chain", "packet-filter"] as const) {
      apply(state, { kind: "fit", botnet: 0, bot: 0, item });
    }
    const bot = state.botnets[0]?.bots[0];
    expect([bot?.payloads.length, bot?.defenses, bot && botStats(bot)]).toEqual([
      3,
      ["packet-filter", "lockdown", "packet-filter"],
      { uptime: 1350, firewall: 490, hardening: 4, stealth: 0.05, lean: "firewall" },
    ]);
  });

  test("Root sits on the map's Root node and the Swarm on the Dead net's first node by seed; the first three tiers' vaults stay where they were", () => {
    const rootNodes = [1, 2, 3, 7, 99].map((seed) => {
      const { nodes } = mapOf(seed);
      const at = nodes.find((node) => vaultAt(seed, node.id) === "root");
      return at && `${at.name} ${at.tier}`;
    });
    expect([
      [1, 4, 6, 9, 12, 15, DEAD_3, ROOT].map((node) => vaultAt(7, node as NodeId)),
      rootNodes,
      nodeOf(mapOf(7), DEAD_3).name,
    ]).toEqual([
      [
        "pawn-shop",
        "tollbooth",
        "substation-9",
        "arcade",
        "paywall",
        "dead-exchange",
        "the-swarm",
        "root",
      ],
      ["Root 6", "Root 6", "Root 6", "Root 6", "Root 6"],
      "Dead 3",
    ]);
  });

  test("the Dead net's nodes offer sweeps of rogue bots and a garrison; Root adds the last vault", () => {
    const state = squat({}, { revealed: [HOME, DEAD_1, ROOT] });
    expect([
      opsAt(state, DEAD_1),
      opsAt(state, ROOT),
      hostilesAt(state, "sweep", DEAD_1),
      hostilesAt(state, "vault", ROOT),
    ]).toEqual([
      ["sweep", "garrison"],
      ["sweep", "garrison", "vault"],
      ["swarm-node", "watchdog", "hardened-process"],
      ["watchdog", "hardened-process", "swarm-node", "root-process"],
    ]);
  });

  test("Root's first clear pays its coin and the root key, and says the game is won", () => {
    const state = squat(
      { uplink: 1 },
      {
        botnets: [{ bots: [], op: null }],
        revealed: mapOf(7).nodes.map((node) => node.id),
        items: { mainframe: 1, "zero-click": 1 },
      },
    );
    apply(state, { kind: "add-bot", botnet: 0, rig: "mainframe" });
    apply(state, { kind: "fit", botnet: 0, bot: 0, item: "zero-click" });
    const botnet = state.botnets[0];
    if (botnet === undefined) throw new Error("no botnet");
    // the last wave, with only Root process left and one hit from offline
    botnet.op = {
      kind: "vault",
      node: ROOT,
      phase: "fight",
      hops: 7,
      waitMs: 0,
      wave: 3,
      foes: [{ kind: "root-process", uptime: 1, firewall: 0, cooldownMs: 4000 }],
    };
    const cleared = [];
    for (let i = 0; i < 100 && state.vaults.length === 0; i++) {
      cleared.push(...tick(state).filter((event) => event.kind === "vault-cleared"));
    }
    expect([cleared, state.vaults, state.items.coin, state.items["root-key"]]).toEqual([
      [{ kind: "vault-cleared", vault: "root" }],
      ["root"],
      // the vault's 25,000 and Root process's own 2,500
      27_500,
      1,
    ]);
  });
});
