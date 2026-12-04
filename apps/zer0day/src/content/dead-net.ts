// Tier 6, the Dead net: its jobs, worked only from a node taken from the rogue bots.

import { type Action, of, one } from "./action.ts";

export const DEAD_NET = {
  "bot-shells": {
    name: "Bot shells",
    department: "scavenging",
    level: 75,
    tier: 6,
    durationMs: 14_000,
    inputs: [],
    xp: 300,
    result: one("bot-shells"),
  },
  "dead-farm": {
    name: "Dead farm",
    department: "breakins",
    level: 75,
    tier: 6,
    durationMs: 16_000,
    inputs: [],
    xp: 400,
    result: {
      kind: "loot",
      table: [
        { item: "bot-alloy", amount: 1, weight: 35 },
        { item: "wiped-cores", amount: 1, weight: 25 },
        { item: "data", amount: 40, weight: 25 },
        { item: "coin", amount: 200, weight: 15 },
      ],
    },
  },
  "bot-alloy": {
    name: "Bot alloy",
    department: "cleaning",
    level: 75,
    tier: 6,
    durationMs: 14_000,
    inputs: of([2, "bot-shells"]),
    xp: 300,
    result: one("bot-alloy"),
  },
  "wiped-cores": {
    name: "Wiped cores",
    department: "cleaning",
    level: 77,
    tier: 6,
    durationMs: 14_000,
    inputs: of([2, "bot-shells"], [1, "water"]),
    xp: 320,
    result: one("wiped-cores"),
  },
  "core-arrays": {
    name: "Core arrays",
    department: "hardware",
    level: 75,
    durationMs: 16_000,
    inputs: of([2, "bot-alloy"], [1, "wiped-cores"]),
    xp: 360,
    result: one("core-arrays"),
  },
} as const satisfies Record<string, Action>;
