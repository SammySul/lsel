import { describe, expect, test } from "bun:test";
import { botStats, hostilesAt, opsAt, vaultAt } from "./botnets.ts";
import { apply } from "./commands.ts";
import { squat } from "./fixture.ts";
import { LEVELS } from "./levels.ts";
import { HOME, type NodeId } from "./map.ts";
import { actionLock, actionShown } from "./rules.ts";

// seed 7: State 2 and State 4 are the gangs', State 1 the Bureau's
const [STATE_1, STATE_2, STATE_4] = [17, 18, 20] as [NodeId, NodeId, NodeId];

describe("tier 4", () => {
  test("a rack carries three payloads and two defenses, on a tower's stats and half again", () => {
    const state = squat(
      { uplink: 1 },
      {
        botnets: [{ bots: [], op: null }],
        items: {
          rack: 1,
          fuzzer: 1,
          "spam-run": 1,
          "zero-click": 1,
          "ping-flood": 1,
          scrambler: 1,
          "packet-filter": 1,
        },
      },
    );
    apply(state, { kind: "add-bot", botnet: 0, rig: "rack" });
    const fits = [
      "fuzzer",
      "spam-run",
      "zero-click",
      "ping-flood",
      "scrambler",
      "packet-filter",
    ] as const;
    for (const item of fits) {
      apply(state, { kind: "fit", botnet: 0, bot: 0, item });
    }
    const bot = state.botnets[0]?.bots[0];
    const stats = bot && botStats(bot);
    expect([
      bot?.payloads.map((payload) => payload.id),
      bot?.defenses,
      stats && { ...stats, stealth: Math.round(stats.stealth * 100) },
      state.items,
    ]).toEqual([
      ["fuzzer", "spam-run", "ping-flood"],
      ["scrambler", "packet-filter"],
      { uptime: 450, firewall: 240, hardening: 0, stealth: 40, lean: "stealth" },
      {
        rack: 0,
        fuzzer: 0,
        "spam-run": 0,
        "zero-click": 1,
        "ping-flood": 0,
        scrambler: 0,
        "packet-filter": 0,
      },
    ]);
  });

  test("a rack is listed with Rack room IV and built from Build-out 45", () => {
    const at = (room: number, level: number) =>
      squat({ "rack-room": room }, { xp: { buildout: LEVELS.toReachNext(level - 1) ?? 0 } });
    expect([
      actionShown(at(3, 45), "rack"),
      actionShown(at(4, 44), "rack"),
      actionLock(at(4, 44), "rack"),
      actionLock(at(4, 45), "rack"),
    ]).toEqual([false, true, { kind: "level", level: 45 }, null]);
  });

  test("Checkpoint and the Wire room take the State net's gang nodes; the first three tiers' vaults stay where they were", () => {
    const state = squat({}, { revealed: [HOME, STATE_1, STATE_2, STATE_4] });
    expect([
      [1, 4, 6, 9, 12, 15, STATE_4, STATE_2].map((node) => vaultAt(7, node as NodeId)),
      opsAt(state, STATE_4),
      opsAt(state, STATE_2),
      hostilesAt(state, "sweep", STATE_2),
    ]).toEqual([
      [
        "pawn-shop",
        "tollbooth",
        "substation-9",
        "arcade",
        "paywall",
        "dead-exchange",
        "checkpoint",
        "wire-room",
      ],
      ["sweep", "garrison", "vault"],
      ["sweep", "garrison", "vault"],
      ["courier", "jammer-crew", "bruiser-crew"],
    ]);
  });
});
