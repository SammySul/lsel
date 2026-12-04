// The jobs the crew repeats, department by department, and what the workbench builds.

import { type Action, MINUTE, of, one } from "./action.ts";
import type { FactionId } from "./factions.ts";
import { ITEMS, type ItemId, type Stack } from "./items.ts";

/** A run through a faction's market: sells `goods` for coin, or buys them. */
function route(
  market: FactionId,
  way: "sell" | "buy",
  amount: number,
  item: ItemId,
  coin: number,
): Action {
  const goods = of([amount, item]);
  return {
    name: `${way === "sell" ? "Sell" : "Buy"} ${amount} ${ITEMS[item].name.toLowerCase()}`,
    department: "fencing",
    level: 1,
    market,
    durationMs: 30_000,
    inputs: way === "sell" ? goods : of([coin, "coin"]),
    xp: 40,
    result: way === "sell" ? { kind: "sale", coin } : { kind: "items", outputs: goods },
  };
}

/** A piece of botnet gear, built at the Workbench once there is an Uplink; two XP a second, as parts are. */
function gear(item: ItemId, level: number, seconds: number, inputs: Stack[]): Action {
  return {
    name: ITEMS[item].name,
    department: "hardware",
    level,
    room: "uplink",
    durationMs: seconds * 1000,
    inputs,
    xp: seconds * 2,
    result: one(item),
  };
}

export const JOBS = {
  "ewaste-dump": {
    name: "E-waste dump",
    department: "scavenging",
    level: 1,
    durationMs: 3000,
    inputs: [],
    xp: 5,
    result: one("e-waste"),
  },
  "rain-barrels": {
    name: "Rain barrels",
    department: "scavenging",
    level: 1,
    durationMs: 3000,
    inputs: [],
    xp: 5,
    result: one("runoff"),
  },
  "office-park": {
    name: "Office park",
    department: "breakins",
    level: 1,
    durationMs: 5000,
    inputs: [],
    xp: 9,
    result: {
      kind: "loot",
      table: [
        { item: "chips", amount: 1, weight: 45 },
        { item: "water", amount: 1, weight: 25 },
        { item: "parts", amount: 1, weight: 20 },
        { item: "handsets", amount: 1, weight: 10 },
      ],
    },
  },
  "lift-handsets": {
    name: "Handsets",
    department: "lifting",
    level: 1,
    durationMs: 4000,
    inputs: [],
    xp: 7,
    result: one("handsets"),
  },
  meals: {
    name: "Meals",
    department: "hydroponics",
    level: 1,
    durationMs: 5000,
    inputs: of([2, "greens"], [1, "water"]),
    xp: 8,
    result: one("meal"),
  },
  chips: {
    name: "Chips",
    department: "cleaning",
    level: 1,
    durationMs: 4000,
    inputs: of([2, "e-waste"]),
    xp: 8,
    result: one("chips"),
  },
  water: {
    name: "Water",
    department: "cleaning",
    level: 1,
    durationMs: 4000,
    inputs: of([2, "runoff"]),
    xp: 8,
    result: one("water"),
  },
  burner: {
    name: "Burners",
    department: "cleaning",
    level: 1,
    durationMs: 4000,
    inputs: of([2, "handsets"]),
    xp: 8,
    result: one("burner"),
  },
  parts: {
    name: "Parts",
    department: "hardware",
    level: 1,
    durationMs: 5000,
    inputs: of([2, "chips"]),
    xp: 10,
    result: one("parts"),
  },
  "badge-cloner": {
    name: "Badge cloner",
    department: "hardware",
    level: 3,
    durationMs: 8 * MINUTE,
    inputs: of([15, "parts"], [10, "chips"]),
    xp: 240,
    result: { kind: "unlock", unlock: "badge-cloner" },
  },
  "ping-flood": gear("ping-flood", 4, 20, of([6, "parts"], [4, "chips"])),
  fuzzer: gear("fuzzer", 5, 20, of([6, "parts"], [4, "chips"])),
  patch: gear("patch", 5, 8, of([2, "parts"], [1, "water"])),
  "spam-run": gear("spam-run", 6, 20, of([6, "parts"], [4, "chips"])),
  "packet-filter": gear("packet-filter", 7, 25, of([8, "parts"], [6, "chips"])),
  lockdown: gear("lockdown", 8, 25, of([8, "parts"], [6, "chips"])),
  "proxy-chain": gear("proxy-chain", 9, 25, of([8, "parts"], [6, "chips"])),
  "syn-flood": gear("syn-flood", 10, 30, of([10, "parts"], [6, "chips"], [1, "burner"])),
  "stack-smash": gear("stack-smash", 11, 30, of([10, "parts"], [6, "chips"], [1, "burner"])),
  "spear-phish": gear("spear-phish", 12, 30, of([10, "parts"], [6, "chips"], [1, "burner"])),
  "scan-block": {
    name: "Scan the block",
    department: "recon",
    level: 1,
    durationMs: 6000,
    inputs: [],
    xp: 10,
    result: one("data"),
  },
  trace: {
    name: "Trace a link",
    department: "recon",
    level: 2,
    durationMs: 2 * MINUTE,
    inputs: [],
    xp: 60,
    result: { kind: "reveal" },
  },
  "sell-chips": route("commons", "sell", 10, "chips", 40),
  "sell-parts": route("commons", "sell", 5, "parts", 60),
  "sell-meals": route("commons", "sell", 5, "meal", 75),
  "sell-burners": route("commons", "sell", 10, "burner", 60),
  "buy-fiber": route("commons", "buy", 5, "fiber", 100),
  "buy-drives": route("commons", "buy", 5, "drives", 80),
} as const satisfies Record<string, Action>;
