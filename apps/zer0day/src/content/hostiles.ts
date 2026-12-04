// Who a botnet fights: the hostiles of each tier, their bosses, and what each drops.

import { FORCES } from "./forces.ts";
import type { Stack } from "./items.ts";
import type { Attack, DefenseType } from "./ops.ts";
import { idsOf } from "./table.ts";

export type Hostile = {
  readonly name: string;
  readonly tier: number;
  /** The defense it leans on: what to fit against it. */
  readonly lean: DefenseType;
  readonly uptime: number;
  readonly firewall: number;
  readonly hardening: number;
  readonly stealth: number;
  readonly attack: Attack;
  /** One of these when it is knocked offline. */
  readonly loot: readonly (Stack & { readonly weight: number })[];
  /** Command XP for beating it. */
  readonly xp: number;
};

const hostiles = {
  lookout: {
    name: "Lookout",
    tier: 1,
    lean: "stealth",
    uptime: 54,
    firewall: 0,
    hardening: 0,
    stealth: 0.3,
    attack: { type: "lure", everyMs: 3000, min: 6, max: 12, accuracy: 0.8 },
    loot: [
      { item: "coin", amount: 6, weight: 40 },
      { item: "handsets", amount: 1, weight: 30 },
      { item: "chips", amount: 2, weight: 30 },
    ],
    xp: 10,
  },
  tagger: {
    name: "Tagger",
    tier: 1,
    lean: "firewall",
    uptime: 36,
    firewall: 42,
    hardening: 0,
    stealth: 0.05,
    attack: { type: "flood", everyMs: 2000, min: 3, max: 9, accuracy: 0.85 },
    loot: [
      { item: "coin", amount: 6, weight: 40 },
      { item: "parts", amount: 1, weight: 30 },
      { item: "data", amount: 2, weight: 30 },
    ],
    xp: 10,
  },
  bruiser: {
    name: "Bruiser",
    tier: 1,
    lean: "hardening",
    uptime: 78,
    firewall: 0,
    hardening: 4,
    stealth: 0,
    attack: { type: "exploit", everyMs: 4000, min: 12, max: 21, accuracy: 0.75 },
    loot: [
      { item: "coin", amount: 10, weight: 40 },
      { item: "parts", amount: 2, weight: 30 },
      { item: "burner", amount: 1, weight: 30 },
    ],
    xp: 14,
  },
  broker: {
    name: "The Broker",
    tier: 1,
    lean: "stealth",
    uptime: 420,
    firewall: 30,
    hardening: 0,
    stealth: 0.35,
    attack: { type: "lure", everyMs: 3000, min: 21, max: 33, accuracy: 0.85 },
    loot: [{ item: "coin", amount: 60, weight: 1 }],
    xp: 60,
  },
  collector: {
    name: "The Collector",
    tier: 1,
    lean: "hardening",
    uptime: 480,
    firewall: 0,
    hardening: 6,
    stealth: 0,
    attack: { type: "exploit", everyMs: 4000, min: 30, max: 45, accuracy: 0.8 },
    loot: [{ item: "coin", amount: 90, weight: 1 }],
    xp: 80,
  },
  dealer: {
    name: "Dealer",
    tier: 2,
    lean: "stealth",
    uptime: 132,
    firewall: 0,
    hardening: 0,
    stealth: 0.35,
    attack: { type: "lure", everyMs: 3000, min: 15, max: 27, accuracy: 0.8 },
    loot: [
      { item: "coin", amount: 20, weight: 40 },
      { item: "fiber", amount: 1, weight: 30 },
      { item: "burner", amount: 2, weight: 30 },
    ],
    xp: 30,
  },
  jammer: {
    name: "Jammer",
    tier: 2,
    lean: "firewall",
    uptime: 90,
    firewall: 102,
    hardening: 0,
    stealth: 0.05,
    attack: { type: "flood", everyMs: 2000, min: 9, max: 18, accuracy: 0.85 },
    loot: [
      { item: "coin", amount: 20, weight: 40 },
      { item: "drives", amount: 1, weight: 30 },
      { item: "data", amount: 5, weight: 30 },
    ],
    xp: 30,
  },
  enforcer: {
    name: "Enforcer",
    tier: 2,
    lean: "hardening",
    uptime: 186,
    firewall: 0,
    hardening: 8,
    stealth: 0,
    attack: { type: "exploit", everyMs: 4000, min: 27, max: 45, accuracy: 0.75 },
    loot: [
      { item: "coin", amount: 30, weight: 40 },
      { item: "fiber", amount: 2, weight: 30 },
      { item: "parts", amount: 4, weight: 30 },
    ],
    xp: 40,
  },
  lineman: {
    name: "The Lineman",
    tier: 2,
    lean: "firewall",
    uptime: 480,
    firewall: 180,
    hardening: 0,
    stealth: 0.05,
    attack: { type: "flood", everyMs: 2000, min: 18, max: 30, accuracy: 0.85 },
    loot: [{ item: "coin", amount: 150, weight: 1 }],
    xp: 160,
  },
  owner: {
    name: "The Owner",
    tier: 2,
    lean: "stealth",
    uptime: 600,
    firewall: 0,
    hardening: 0,
    stealth: 0.4,
    attack: { type: "lure", everyMs: 3000, min: 27, max: 42, accuracy: 0.85 },
    loot: [{ item: "coin", amount: 200, weight: 1 }],
    xp: 200,
  },
  fixer: {
    name: "Fixer",
    tier: 3,
    lean: "stealth",
    uptime: 220,
    firewall: 0,
    hardening: 0,
    stealth: 0.4,
    attack: { type: "lure", everyMs: 3000, min: 24, max: 39, accuracy: 0.8 },
    loot: [
      { item: "coin", amount: 40, weight: 40 },
      { item: "circuits", amount: 1, weight: 30 },
      { item: "burner", amount: 3, weight: 30 },
    ],
    xp: 60,
  },
  spoofer: {
    name: "Spoofer",
    tier: 3,
    lean: "firewall",
    uptime: 150,
    firewall: 170,
    hardening: 0,
    stealth: 0.05,
    attack: { type: "flood", everyMs: 2000, min: 15, max: 27, accuracy: 0.85 },
    loot: [
      { item: "coin", amount: 40, weight: 40 },
      { item: "drives", amount: 2, weight: 30 },
      { item: "data", amount: 8, weight: 30 },
    ],
    xp: 60,
  },
  heavy: {
    name: "Heavy",
    tier: 3,
    lean: "hardening",
    uptime: 300,
    firewall: 0,
    hardening: 12,
    stealth: 0,
    attack: { type: "exploit", everyMs: 4000, min: 42, max: 66, accuracy: 0.75 },
    loot: [
      { item: "coin", amount: 60, weight: 40 },
      { item: "fiber", amount: 3, weight: 30 },
      { item: "circuits", amount: 1, weight: 30 },
    ],
    xp: 80,
  },
  auditor: {
    name: "The Auditor",
    tier: 3,
    lean: "hardening",
    uptime: 600,
    firewall: 0,
    hardening: 12,
    stealth: 0,
    attack: { type: "exploit", everyMs: 4000, min: 42, max: 63, accuracy: 0.8 },
    loot: [{ item: "coin", amount: 300, weight: 1 }],
    xp: 320,
  },
  founder: {
    name: "The Founder",
    tier: 3,
    lean: "firewall",
    uptime: 1000,
    firewall: 300,
    hardening: 0,
    stealth: 0.05,
    attack: { type: "flood", everyMs: 2000, min: 39, max: 57, accuracy: 0.85 },
    loot: [{ item: "coin", amount: 350, weight: 1 }],
    xp: 360,
  },
  crawler: {
    name: "Crawler",
    tier: 5,
    lean: "stealth",
    uptime: 420,
    firewall: 0,
    hardening: 0,
    stealth: 0.45,
    attack: { type: "lure", everyMs: 3000, min: 42, max: 66, accuracy: 0.8 },
    loot: [
      { item: "coin", amount: 120, weight: 40 },
      { item: "controllers", amount: 1, weight: 30 },
      { item: "burner", amount: 6, weight: 30 },
    ],
    xp: 140,
  },
  spammer: {
    name: "Spammer",
    tier: 5,
    lean: "firewall",
    uptime: 300,
    firewall: 380,
    hardening: 0,
    stealth: 0.05,
    attack: { type: "flood", everyMs: 2000, min: 30, max: 54, accuracy: 0.85 },
    loot: [
      { item: "coin", amount: 120, weight: 40 },
      { item: "server-boards", amount: 3, weight: 30 },
      { item: "data", amount: 20, weight: 30 },
    ],
    xp: 140,
  },
  daemon: {
    name: "Daemon",
    tier: 5,
    lean: "hardening",
    uptime: 560,
    firewall: 0,
    hardening: 14,
    stealth: 0,
    attack: { type: "exploit", everyMs: 4000, min: 90, max: 140, accuracy: 0.75 },
    loot: [
      { item: "coin", amount: 160, weight: 40 },
      { item: "coolant", amount: 3, weight: 30 },
      { item: "controllers", amount: 1, weight: 30 },
    ],
    xp: 180,
  },
  librarian: {
    name: "The Librarian",
    tier: 5,
    lean: "stealth",
    uptime: 1300,
    firewall: 0,
    hardening: 0,
    stealth: 0.45,
    attack: { type: "lure", everyMs: 3000, min: 60, max: 90, accuracy: 0.85 },
    loot: [{ item: "coin", amount: 700, weight: 1 }],
    xp: 700,
  },
  twin: {
    name: "The Twin",
    tier: 5,
    lean: "hardening",
    uptime: 1800,
    firewall: 0,
    hardening: 16,
    stealth: 0,
    attack: { type: "exploit", everyMs: 4000, min: 96, max: 144, accuracy: 0.8 },
    loot: [{ item: "coin", amount: 800, weight: 1 }],
    xp: 800,
  },
} as const satisfies Record<string, Hostile>;

// the factions' forces live in their own table
const all = { ...hostiles, ...FORCES };

export type HostileId = keyof typeof all;
export const HOSTILES: Readonly<Record<HostileId, Hostile>> = all;
export const HOSTILE_IDS = idsOf(all);
