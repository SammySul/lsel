// The vaults: fixed runs of waves ending in a boss, two a tier, each with a unique piece among its first-clear reward.

import type { HostileId } from "./hostiles.ts";
import type { Stack } from "./items.ts";
import { idsOf } from "./table.ts";

export type Group = readonly HostileId[];

/** A fixed run of waves ending in a boss. The first clear pays `reward`, a unique piece among it. */
export type Vault = {
  readonly name: string;
  readonly tier: number;
  readonly waves: readonly Group[];
  readonly reward: readonly Stack[];
  /** It sits on the map's Root node, not on one the seed picks; its first clear ends the game. */
  readonly root?: true;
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
  "substation-9": {
    name: "Substation 9",
    tier: 2,
    waves: [
      ["jammer", "jammer"],
      ["jammer", "enforcer", "dealer"],
      ["lineman", "jammer"],
    ],
    reward: [
      { item: "coin", amount: 600 },
      { item: "line-surge", amount: 1 },
    ],
  },
  arcade: {
    name: "The Arcade",
    tier: 2,
    waves: [
      ["dealer", "dealer"],
      ["dealer", "enforcer", "jammer"],
      ["owner", "dealer"],
    ],
    reward: [
      { item: "coin", amount: 800 },
      { item: "token-box", amount: 1 },
    ],
  },
  paywall: {
    name: "The Paywall",
    tier: 3,
    waves: [
      ["heavy", "heavy"],
      ["heavy", "fixer", "spoofer"],
      ["chief-auditor", "heavy"],
    ],
    reward: [
      { item: "coin", amount: 1500 },
      { item: "zero-click", amount: 1 },
    ],
  },
  "dead-exchange": {
    name: "Dead Exchange",
    tier: 3,
    waves: [
      ["spoofer", "spoofer"],
      ["spoofer", "heavy", "fixer"],
      ["founder", "spoofer"],
    ],
    reward: [
      { item: "coin", amount: 2000 },
      { item: "mirror-rack", amount: 1 },
    ],
  },
  checkpoint: {
    name: "Checkpoint",
    tier: 4,
    waves: [
      ["bruiser-crew", "bruiser-crew"],
      ["bruiser-crew", "jammer-crew"],
      ["sergeant", "bruiser-crew"],
    ],
    reward: [
      { item: "coin", amount: 4000 },
      { item: "forged-pass", amount: 1 },
    ],
  },
  "wire-room": {
    name: "The Wire room",
    tier: 4,
    waves: [
      ["courier", "courier"],
      ["courier", "jammer-crew"],
      ["handler", "courier"],
    ],
    reward: [
      { item: "coin", amount: 5000 },
      { item: "scrambler", amount: 1 },
    ],
  },
  "quiet-stacks": {
    name: "Quiet Stacks",
    tier: 5,
    waves: [
      ["crawler", "crawler"],
      ["crawler", "daemon", "spammer"],
      ["librarian", "crawler"],
    ],
    reward: [
      { item: "coin", amount: 4000 },
      { item: "bookworm", amount: 1 },
    ],
  },
  mirror: {
    name: "The Mirror",
    tier: 5,
    waves: [
      ["daemon", "daemon"],
      ["daemon", "spammer", "crawler"],
      ["twin", "daemon"],
    ],
    reward: [
      { item: "coin", amount: 5000 },
      { item: "reflector", amount: 1 },
    ],
  },
  "the-swarm": {
    name: "The Swarm",
    tier: 6,
    waves: [
      ["swarm-node", "swarm-node"],
      ["swarm-node", "watchdog", "hardened-process"],
      ["swarm-core", "swarm-node"],
    ],
    reward: [
      { item: "coin", amount: 10_000 },
      { item: "swarm-call", amount: 1 },
    ],
  },
  root: {
    name: "Root",
    tier: 6,
    waves: [
      ["watchdog", "watchdog"],
      ["hardened-process", "swarm-node", "watchdog"],
      ["swarm-node", "swarm-node", "hardened-process"],
      ["root-process", "hardened-process"],
    ],
    reward: [
      { item: "coin", amount: 25_000 },
      { item: "root-key", amount: 1 },
    ],
    root: true,
  },
} as const satisfies Record<string, Vault>;

export type VaultId = keyof typeof vaults;
export const VAULTS: Readonly<Record<VaultId, Vault>> = vaults;
export const VAULT_IDS = idsOf(vaults);
