import { describe, expect, test } from "bun:test";
import { botStats, opsAt, vaultAt } from "./botnets.ts";
import { apply } from "./commands.ts";
import { squat } from "./fixture.ts";
import { HOME, type NodeId } from "./map.ts";

// seed 7: Corp 2 and Corp 5 are the Conglomerate's, Corp 4 the gangs'
const [CORP_2, CORP_4, CORP_5] = [12, 14, 15] as [NodeId, NodeId, NodeId];

describe("tier 3", () => {
  test("a tower carries two payloads and two defenses: a select per defense slot swaps only its own", () => {
    const state = squat(
      { uplink: 1 },
      {
        botnets: [{ bots: [], op: null }],
        items: { tower: 1, "packet-filter": 1, lockdown: 1, "proxy-chain": 1, "token-box": 1 },
      },
    );
    apply(state, { kind: "add-bot", botnet: 0, rig: "tower" });
    apply(state, { kind: "fit", botnet: 0, bot: 0, item: "packet-filter" });
    apply(state, { kind: "fit", botnet: 0, bot: 0, item: "lockdown" });
    apply(state, { kind: "fit", botnet: 0, bot: 0, item: "proxy-chain", slot: 1 });
    apply(state, { kind: "fit", botnet: 0, bot: 0, item: "token-box" });
    const bot = state.botnets[0]?.bots[0];
    expect([bot?.defenses, bot && botStats(bot), state.items]).toEqual([
      ["packet-filter", "token-box"],
      { uptime: 300, firewall: 165, hardening: 0, stealth: 0.35, lean: "firewall" },
      { tower: 0, "packet-filter": 0, lockdown: 1, "proxy-chain": 1, "token-box": 0 },
    ]);
  });

  test("the Paywall and Dead Exchange take two of the Corporate net's nodes; the first two tiers' vaults stay where they were", () => {
    const state = squat({}, { revealed: [HOME, CORP_2, CORP_4, CORP_5] });
    expect([
      [1, 4, 6, 9, CORP_2, CORP_5].map((node) => vaultAt(7, node as NodeId)),
      opsAt(state, CORP_2),
      opsAt(state, CORP_4),
    ]).toEqual([
      ["pawn-shop", "tollbooth", "substation-9", "arcade", "paywall", "dead-exchange"],
      ["garrison", "vault"],
      ["sweep", "garrison"],
    ]);
  });
});
