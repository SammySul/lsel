import { describe, expect, test } from "bun:test";
import { botStats, hostilesAt, opsAt, vaultAt } from "./botnets.ts";
import { apply } from "./commands.ts";
import { squat } from "./fixture.ts";
import { LEVELS } from "./levels.ts";
import { HOME, type NodeId } from "./map.ts";
import { actionLock, actionShown } from "./rules.ts";

// seed 7: Deep 1 and Deep 3 are the bots', Deep 6 the Archivists'; State 3 borders Deep 3
const [STATE_3, DEEP_1, DEEP_3, DEEP_6] = [19, 23, 25, 28] as [NodeId, NodeId, NodeId, NodeId];

describe("tier 5's fights", () => {
  test("a cluster carries three payloads and three defenses", () => {
    const state = squat(
      { uplink: 1 },
      {
        botnets: [{ bots: [], op: null }],
        items: {
          cluster: 1,
          bookworm: 1,
          "zero-click": 1,
          "line-surge": 1,
          "spear-phish": 1,
          reflector: 1,
          "packet-filter": 1,
          "proxy-chain": 1,
          lockdown: 1,
        },
      },
    );
    apply(state, { kind: "add-bot", botnet: 0, rig: "cluster" });
    for (const item of ["bookworm", "zero-click", "line-surge", "spear-phish"] as const) {
      apply(state, { kind: "fit", botnet: 0, bot: 0, item });
    }
    for (const item of ["reflector", "packet-filter", "proxy-chain", "lockdown"] as const) {
      apply(state, { kind: "fit", botnet: 0, bot: 0, item });
    }
    const bot = state.botnets[0]?.bots[0];
    expect([bot?.payloads.map((p) => p.id), bot?.defenses, bot && botStats(bot)]).toEqual([
      ["bookworm", "zero-click", "spear-phish"],
      ["reflector", "packet-filter", "lockdown"],
      { uptime: 675, firewall: 365, hardening: 18, stealth: 0.05, lean: "hardening" },
    ]);
  });

  test("Quiet Stacks and the Mirror take two of the Deep net's nodes; the first three tiers' vaults stay where they were", () => {
    const state = squat({}, { revealed: [HOME, DEEP_1, DEEP_3, DEEP_6] });
    expect([
      [1, 4, 6, 9, 12, 15, DEEP_1, DEEP_6].map((node) => vaultAt(7, node as NodeId)),
      opsAt(state, DEEP_1),
      opsAt(state, DEEP_3),
      opsAt(state, DEEP_6),
    ]).toEqual([
      [
        "pawn-shop",
        "tollbooth",
        "substation-9",
        "arcade",
        "paywall",
        "dead-exchange",
        "mirror",
        "quiet-stacks",
      ],
      ["sweep", "garrison", "vault"],
      ["sweep", "garrison"],
      ["garrison", "vault"],
    ]);
  });

  test("rogue bots sweep, hold and raid from the Deep net, and each vault ends with its boss", () => {
    const state = squat({}, { revealed: [HOME, STATE_3, DEEP_1, DEEP_3, DEEP_6] });
    state.cells.push({ node: STATE_3, spec: null, addons: [], stored: 0 });
    state.raid = { node: STATE_3, tier: 5 };
    expect([
      hostilesAt(state, "sweep", DEEP_3),
      hostilesAt(state, "garrison", DEEP_3),
      hostilesAt(state, "raid", STATE_3),
      hostilesAt(state, "vault", DEEP_6),
      hostilesAt(state, "vault", DEEP_1),
    ]).toEqual([
      ["crawler", "spammer", "daemon"],
      ["crawler", "spammer", "daemon"],
      ["crawler", "spammer", "daemon"],
      ["crawler", "daemon", "spammer", "librarian"],
      ["daemon", "spammer", "crawler", "twin"],
    ]);
  });

  test("a cluster is built at Build-out 60 once there is a Rack room V", () => {
    const at = (rack: number, level: number) => {
      const state = squat({ workbench: 1, "rack-room": rack });
      state.xp.buildout = LEVELS.toReachNext(level - 1) ?? 0;
      return [actionShown(state, "cluster"), actionLock(state, "cluster")];
    };
    expect([at(4, 60), at(5, 59), at(5, 60)]).toEqual([
      [false, null],
      [true, { kind: "level", level: 60 }],
      [true, null],
    ]);
  });
});
