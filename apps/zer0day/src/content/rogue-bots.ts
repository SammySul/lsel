// The Dead net's rogue bots, tier 6: the strongest hostiles in the game, and the two bosses at its end.

import type { Hostile } from "./hostiles.ts";

const rogueBots = {
  "swarm-node": {
    name: "Swarm node",
    tier: 6,
    lean: "stealth",
    uptime: 600,
    firewall: 0,
    hardening: 0,
    stealth: 0.45,
    attack: { type: "lure", everyMs: 3000, min: 60, max: 90, accuracy: 0.8 },
    loot: [
      { item: "coin", amount: 150, weight: 40 },
      { item: "core-arrays", amount: 1, weight: 30 },
      { item: "burner", amount: 6, weight: 30 },
    ],
    xp: 240,
  },
  watchdog: {
    name: "Watchdog",
    tier: 6,
    lean: "firewall",
    uptime: 450,
    firewall: 500,
    hardening: 0,
    stealth: 0.05,
    attack: { type: "flood", everyMs: 2000, min: 36, max: 60, accuracy: 0.85 },
    loot: [
      { item: "coin", amount: 150, weight: 40 },
      { item: "core-arrays", amount: 1, weight: 30 },
      { item: "data", amount: 40, weight: 30 },
    ],
    xp: 240,
  },
  "hardened-process": {
    name: "Hardened process",
    tier: 6,
    lean: "hardening",
    uptime: 900,
    firewall: 0,
    hardening: 18,
    stealth: 0,
    attack: { type: "exploit", everyMs: 4000, min: 100, max: 150, accuracy: 0.75 },
    loot: [
      { item: "coin", amount: 200, weight: 40 },
      { item: "core-arrays", amount: 1, weight: 30 },
      { item: "parts", amount: 20, weight: 30 },
    ],
    xp: 300,
  },
  "swarm-core": {
    name: "Swarm core",
    tier: 6,
    lean: "stealth",
    uptime: 1600,
    firewall: 0,
    hardening: 0,
    stealth: 0.45,
    attack: { type: "lure", everyMs: 3000, min: 75, max: 110, accuracy: 0.85 },
    loot: [{ item: "coin", amount: 1000, weight: 1 }],
    xp: 1200,
  },
  "root-process": {
    name: "Root process",
    tier: 6,
    lean: "hardening",
    uptime: 4500,
    firewall: 600,
    hardening: 20,
    stealth: 0.1,
    attack: { type: "exploit", everyMs: 4000, min: 165, max: 245, accuracy: 0.85 },
    loot: [{ item: "coin", amount: 2500, weight: 1 }],
    xp: 3000,
  },
} as const satisfies Record<string, Hostile>;

type RogueBotId = keyof typeof rogueBots;
export const ROGUE_BOTS: Readonly<Record<RogueBotId, Hostile>> = rogueBots;
