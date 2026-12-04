// Botnet gear and what it fights: rigs, payloads, defenses, sweeps, garrisons and raids.

import type { ItemId } from "./items.ts";
import { idsOf } from "./table.ts";
import type { Group } from "./vaults.ts";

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
  laptop: {
    name: "Laptop",
    tier: 2,
    uptime: 200,
    firewall: 60,
    hardening: 0,
    stealth: 0.05,
    payloads: 2,
    defenses: 1,
  },
  tower: {
    name: "Tower",
    tier: 3,
    uptime: 300,
    firewall: 90,
    hardening: 0,
    stealth: 0.05,
    payloads: 2,
    defenses: 2,
  },
  rack: {
    name: "Rack",
    tier: 4,
    uptime: 450,
    firewall: 135,
    hardening: 0,
    stealth: 0.05,
    payloads: 3,
    defenses: 2,
  },
  cluster: {
    name: "Cluster",
    tier: 5,
    uptime: 675,
    firewall: 200,
    hardening: 0,
    stealth: 0.05,
    payloads: 3,
    defenses: 3,
  },
  // about two clusters, each about 2.25 towers
  mainframe: {
    name: "Mainframe",
    tier: 6,
    uptime: 1350,
    firewall: 400,
    hardening: 0,
    stealth: 0.05,
    payloads: 3,
    defenses: 3,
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
  "line-surge": { type: "flood", everyMs: 4000, min: 39, max: 54, accuracy: 0.85 },
  "zero-click": { type: "exploit", everyMs: 4000, min: 54, max: 72, accuracy: 0.9 },
  "forged-pass": { type: "lure", everyMs: 4000, min: 66, max: 90, accuracy: 0.9 },
  bookworm: { type: "lure", everyMs: 4000, min: 84, max: 108, accuracy: 0.9 },
  "swarm-call": { type: "flood", everyMs: 4000, min: 72, max: 96, accuracy: 0.9 },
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
  "token-box": { type: "stealth", firewall: 30, hardening: 0, stealth: 0.3 },
  "mirror-rack": { type: "firewall", firewall: 90, hardening: 0, stealth: 0.1 },
  scrambler: { type: "stealth", firewall: 60, hardening: 0, stealth: 0.35 },
  reflector: { type: "hardening", firewall: 120, hardening: 14, stealth: 0 },
  "root-key": { type: "hardening", firewall: 150, hardening: 16, stealth: 0.1 },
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

export { HOSTILE_IDS, HOSTILES, type Hostile, type HostileId } from "./hostiles.ts";

/** The groups a sweep meets on a node of each tier, one at random each time; a tier without any cannot be fought yet. */
export const SWEEPS: Readonly<Record<number, readonly Group[]>> = {
  1: [["lookout"], ["tagger"], ["bruiser"], ["lookout", "tagger"], ["tagger", "bruiser"]],
  2: [["dealer"], ["jammer"], ["enforcer"], ["dealer", "jammer"], ["jammer", "enforcer"]],
  3: [["fixer"], ["spoofer"], ["heavy"], ["fixer", "spoofer"], ["spoofer", "heavy"]],
  4: [
    ["courier"],
    ["jammer-crew"],
    ["bruiser-crew"],
    ["courier", "jammer-crew"],
    ["jammer-crew", "bruiser-crew"],
  ],
  5: [["crawler"], ["spammer"], ["daemon"], ["crawler", "spammer"], ["spammer", "daemon"]],
  6: [
    ["swarm-node"],
    ["watchdog"],
    ["hardened-process"],
    ["swarm-node", "watchdog"],
    ["watchdog", "hardened-process"],
  ],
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
  3: [
    ["fixer", "fixer"],
    ["spoofer", "heavy"],
    ["heavy", "fixer", "spoofer"],
  ],
  4: [
    ["courier", "courier"],
    ["jammer-crew", "bruiser-crew", "courier"],
    ["bruiser-crew", "courier", "jammer-crew"],
  ],
  5: [
    ["crawler", "crawler"],
    ["spammer", "daemon"],
    ["daemon", "crawler", "spammer"],
  ],
  6: [
    ["swarm-node", "swarm-node"],
    ["watchdog", "hardened-process"],
    ["hardened-process", "watchdog"],
  ],
};

export { VAULT_IDS, VAULTS, type Vault, type VaultId } from "./vaults.ts";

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
  3: [
    ["fixer", "spoofer"],
    ["spoofer", "heavy"],
  ],
  4: [
    ["courier", "jammer-crew"],
    ["jammer-crew", "bruiser-crew"],
  ],
  5: [
    ["crawler", "spammer"],
    ["spammer", "daemon"],
  ],
  6: [
    ["swarm-node", "watchdog"],
    ["watchdog", "hardened-process"],
  ],
};
/** A raid may start this often in open play; a raided cell gives this share of its output. */
export const RAID_EVERY_MS: readonly [number, number] = [20 * 60_000, 40 * 60_000];
export const RAIDED_OUTPUT = 0.5;
/** A Listening post hears a raid this long before its roll. */
export const RAID_WARN_MS = 2 * 60_000;
