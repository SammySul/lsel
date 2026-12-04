// Botnet gear and what it fights: rigs, payloads, defenses, hostiles, garrisons and vaults.

import type { ItemId, Stack } from "./items.ts";
import { idsOf } from "./table.ts";

export type PayloadType = "flood" | "exploit" | "lure";
export type DefenseType = "firewall" | "hardening" | "stealth";

export const PAYLOAD_TYPES: Readonly<Record<PayloadType, string>> = {
  flood: "Floods",
  exploit: "Exploits",
  lure: "Lures",
};

export const DEFENSE_TYPES: Readonly<Record<DefenseType, string>> = {
  firewall: "Firewalls",
  hardening: "Hardening",
  stealth: "Stealth",
};

/** What each payload type is strong and weak against: whoever is hit leans on one defense. */
export const EDGES: Readonly<
  Record<PayloadType, { readonly strong: DefenseType; readonly weak: DefenseType }>
> = {
  flood: { strong: "firewall", weak: "stealth" },
  exploit: { strong: "hardening", weak: "firewall" },
  lure: { strong: "stealth", weak: "hardening" },
};

export const STRONG = 1.5;
export const WEAK = 0.75;

/** How much a payload's damage is multiplied against a target leaning on `lean`. */
export function edge(type: PayloadType, lean: DefenseType | null): number {
  if (lean === EDGES[type].strong) return STRONG;
  return lean === EDGES[type].weak ? WEAK : 1;
}

/** The ops levels: a payload type's from damage dealt with it, Defense from damage taken, Command from groups beaten. */
export type SkillId = PayloadType | "defense" | "command";

export const SKILLS: Readonly<Record<SkillId, string>> = {
  flood: "Floods",
  exploit: "Exploits",
  lure: "Lures",
  defense: "Defense",
  command: "Command",
};
export const SKILL_IDS = idsOf(SKILLS);

/** Each level of a payload type adds this much to its damage; each Defense level takes as much off what is taken, to half at most. */
/** Ops XP for each point of damage dealt or taken. */
export const XP_PER_DAMAGE = 0.3;
export const DAMAGE_PER_LEVEL = 0.01;
export const DEFENSE_PER_LEVEL = 0.005;

/** The Command levels at which a botnet takes one more bot, after the first. */
export const BOT_LEVELS = [10, 25, 45, 65, 85] as const;

/** A rig running out on the net is a bot. Its id is its item's. */
export type Rig = {
  readonly name: string;
  readonly tier: number;
  readonly uptime: number;
  readonly firewall: number;
  /** Taken off every hit. */
  readonly hardening: number;
  /** The share of attacks that miss it. */
  readonly stealth: number;
  /** How many payloads and defenses it carries. */
  readonly payloads: number;
  readonly defenses: number;
};

const rigs = {
  board: {
    name: "Board",
    tier: 1,
    uptime: 180,
    firewall: 60,
    hardening: 0,
    stealth: 0.05,
    payloads: 1,
    defenses: 1,
  },
} as const satisfies Partial<Record<ItemId, Rig>>;

export type RigId = keyof typeof rigs;
export const RIGS: Readonly<Record<RigId, Rig>> = rigs;
export const RIG_IDS = idsOf(rigs);

/** An attack: how often, how hard, and how likely to land on a target with no stealth. */
export type Attack = {
  readonly type: PayloadType;
  readonly everyMs: number;
  readonly min: number;
  readonly max: number;
  readonly accuracy: number;
};

const rapid = (type: PayloadType): Attack => ({
  type,
  everyMs: 2000,
  min: 9,
  max: 15,
  accuracy: 0.85,
});
const heavy = (type: PayloadType): Attack => ({
  type,
  everyMs: 4000,
  min: 21,
  max: 33,
  accuracy: 0.8,
});

// each tier has a rapid and a heavy variant of every type; the last is a vault's unique piece
const payloads = {
  "ping-flood": rapid("flood"),
  "syn-flood": heavy("flood"),
  fuzzer: rapid("exploit"),
  "stack-smash": heavy("exploit"),
  "spam-run": rapid("lure"),
  "spear-phish": heavy("lure"),
  "brokers-ledger": { type: "lure", everyMs: 4000, min: 30, max: 42, accuracy: 0.9 },
} as const satisfies Partial<Record<ItemId, Attack>>;

export type PayloadId = keyof typeof payloads;
export const PAYLOADS: Readonly<Record<PayloadId, Attack>> = payloads;
export const PAYLOAD_IDS = idsOf(payloads);

/** What a fitted defense adds to its bot, which then leans on its type. */
export type Defense = {
  readonly type: DefenseType;
  readonly firewall: number;
  readonly hardening: number;
  readonly stealth: number;
};

const defenses = {
  "packet-filter": { type: "firewall", firewall: 45, hardening: 0, stealth: 0 },
  lockdown: { type: "hardening", firewall: 0, hardening: 4, stealth: 0 },
  "proxy-chain": { type: "stealth", firewall: 0, hardening: 0, stealth: 0.2 },
  "toll-tag": { type: "hardening", firewall: 30, hardening: 6, stealth: 0 },
} as const satisfies Partial<Record<ItemId, Defense>>;

export type DefenseId = keyof typeof defenses;
export const DEFENSES: Readonly<Record<DefenseId, Defense>> = defenses;
export const DEFENSE_IDS = idsOf(defenses);

/** What one patch gives back, as a share of a bot's uptime, and how long before it can take another. */
export const PATCH_SHARE = 0.4;
export const PATCH_EVERY_MS = 30_000;
/** The thresholds a player can set: a bot under this share of its uptime takes a patch. */
export const PATCH_LEVELS = [0, 0.2, 0.4, 0.6, 0.8] as const;
export const PATCH_DEFAULT = 0.4;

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
} as const satisfies Record<string, Hostile>;

export type HostileId = keyof typeof hostiles;
export const HOSTILES: Readonly<Record<HostileId, Hostile>> = hostiles;
export const HOSTILE_IDS = idsOf(hostiles);

type Group = readonly HostileId[];

/** The groups a sweep meets on a node of each tier, one at random each time; a tier without any cannot be fought yet. */
export const SWEEPS: Readonly<Record<number, readonly Group[]>> = {
  1: [["lookout"], ["tagger"], ["bruiser"], ["lookout", "tagger"], ["tagger", "bruiser"]],
  2: [["dealer"], ["jammer"], ["enforcer"], ["dealer", "jammer"], ["jammer", "enforcer"]],
};

/** The waves that hold a gang or rogue bot node of each tier. */
export const GARRISONS: Readonly<Record<number, readonly Group[]>> = {
  1: [
    ["lookout", "lookout", "tagger"],
    ["tagger", "bruiser", "bruiser"],
    ["bruiser", "bruiser", "lookout", "tagger"],
  ],
  2: [
    ["dealer", "dealer"],
    ["jammer", "enforcer"],
    ["enforcer", "dealer", "jammer"],
  ],
};

/** A fixed run of waves ending in a boss. The first clear pays `reward`, a unique piece among it. */
export type Vault = {
  readonly name: string;
  readonly tier: number;
  readonly waves: readonly Group[];
  readonly reward: readonly Stack[];
};

// two a tier, in the order they are placed on their tier's nodes
const vaults = {
  "pawn-shop": {
    name: "The Pawn shop",
    tier: 1,
    waves: [
      ["lookout", "lookout", "tagger"],
      ["lookout", "lookout", "bruiser", "tagger"],
      ["broker", "lookout", "lookout"],
    ],
    reward: [
      { item: "coin", amount: 150 },
      { item: "brokers-ledger", amount: 1 },
    ],
  },
  tollbooth: {
    name: "The Tollbooth",
    tier: 1,
    waves: [
      ["bruiser", "tagger", "tagger"],
      ["bruiser", "bruiser", "tagger", "lookout"],
      ["collector", "bruiser", "bruiser"],
    ],
    reward: [
      { item: "coin", amount: 250 },
      { item: "toll-tag", amount: 1 },
    ],
  },
} as const satisfies Record<string, Vault>;

export type VaultId = keyof typeof vaults;
export const VAULTS: Readonly<Record<VaultId, Vault>> = vaults;
export const VAULT_IDS = idsOf(vaults);

/** A hop takes this long, out and back, and burns a burner on the way out. */
export const HOP_MS = 5000;
/** The pause between two groups. */
export const REST_MS = 3000;
/** A bot knocked offline is whole again this long after it is home. */
export const REBUILD_MS = 120_000;
/** The share of its full firewall that comes back each second. */
export const FIREWALL_REGEN = 0.02;

/** The waves of a raid on a cell, by the tier of the node it comes from. */
export const RAIDS: Readonly<Record<number, readonly Group[]>> = {
  1: [
    ["lookout", "tagger"],
    ["tagger", "bruiser"],
  ],
  2: [
    ["dealer", "jammer"],
    ["jammer", "enforcer"],
  ],
};
/** A raid may start this often in open play; a raided cell gives this share of its output. */
export const RAID_EVERY_MS: readonly [number, number] = [20 * 60_000, 40 * 60_000];
export const RAIDED_OUTPUT = 0.5;
