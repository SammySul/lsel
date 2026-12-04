// Each faction's own forces: who holds its nodes and who raids for it in a war, tuned to its nodes' tier.

import type { FactionId } from "./factions.ts";
import type { Hostile } from "./hostiles.ts";

const forces = {
  // the Commons, tier 2: mesh militia
  "mesh-runner": {
    name: "Mesh runner",
    tier: 2,
    lean: "stealth",
    uptime: 160,
    firewall: 0,
    hardening: 0,
    stealth: 0.35,
    attack: { type: "lure", everyMs: 3000, min: 18, max: 30, accuracy: 0.8 },
    loot: [
      { item: "coin", amount: 20, weight: 40 },
      { item: "meal", amount: 2, weight: 30 },
      { item: "fiber", amount: 1, weight: 30 },
    ],
    xp: 30,
  },
  repeater: {
    name: "Repeater crew",
    tier: 2,
    lean: "firewall",
    uptime: 120,
    firewall: 120,
    hardening: 0,
    stealth: 0.05,
    attack: { type: "flood", everyMs: 2000, min: 12, max: 21, accuracy: 0.85 },
    loot: [
      { item: "coin", amount: 20, weight: 40 },
      { item: "cable-ends", amount: 2, weight: 30 },
      { item: "burner", amount: 2, weight: 30 },
    ],
    xp: 30,
  },
  warden: {
    name: "Block warden",
    tier: 2,
    lean: "hardening",
    uptime: 260,
    firewall: 0,
    hardening: 10,
    stealth: 0,
    attack: { type: "exploit", everyMs: 4000, min: 30, max: 48, accuracy: 0.75 },
    loot: [
      { item: "coin", amount: 30, weight: 40 },
      { item: "drives", amount: 1, weight: 30 },
      { item: "parts", amount: 4, weight: 30 },
    ],
    xp: 40,
  },
  // the Conglomerate, tier 3: corporate security
  auditor: {
    name: "Auditor",
    tier: 3,
    lean: "stealth",
    uptime: 260,
    firewall: 0,
    hardening: 0,
    stealth: 0.4,
    attack: { type: "lure", everyMs: 3000, min: 30, max: 48, accuracy: 0.8 },
    loot: [
      { item: "coin", amount: 50, weight: 40 },
      { item: "chips", amount: 6, weight: 30 },
      { item: "circuits", amount: 1, weight: 30 },
    ],
    xp: 70,
  },
  gatekeeper: {
    name: "Gatekeeper",
    tier: 3,
    lean: "firewall",
    uptime: 200,
    firewall: 220,
    hardening: 0,
    stealth: 0.05,
    attack: { type: "flood", everyMs: 2000, min: 18, max: 33, accuracy: 0.85 },
    loot: [
      { item: "coin", amount: 50, weight: 40 },
      { item: "fiber", amount: 3, weight: 30 },
      { item: "data", amount: 10, weight: 30 },
    ],
    xp: 70,
  },
  contractor: {
    name: "Security contractor",
    tier: 3,
    lean: "hardening",
    uptime: 400,
    firewall: 0,
    hardening: 14,
    stealth: 0,
    attack: { type: "exploit", everyMs: 4000, min: 51, max: 81, accuracy: 0.75 },
    loot: [
      { item: "coin", amount: 70, weight: 40 },
      { item: "drives", amount: 3, weight: 30 },
      { item: "circuits", amount: 1, weight: 30 },
    ],
    xp: 90,
  },
  // the Bureau, tier 4: state units
  "field-agent": {
    name: "Field agent",
    tier: 4,
    lean: "stealth",
    uptime: 520,
    firewall: 0,
    hardening: 0,
    stealth: 0.45,
    attack: { type: "lure", everyMs: 3000, min: 55, max: 85, accuracy: 0.8 },
    loot: [
      { item: "coin", amount: 100, weight: 40 },
      { item: "data", amount: 20, weight: 30 },
      { item: "circuits", amount: 2, weight: 30 },
    ],
    xp: 140,
  },
  wiretap: {
    name: "Wiretap unit",
    tier: 4,
    lean: "firewall",
    uptime: 380,
    firewall: 450,
    hardening: 0,
    stealth: 0.05,
    attack: { type: "flood", everyMs: 2000, min: 33, max: 60, accuracy: 0.85 },
    loot: [
      { item: "coin", amount: 100, weight: 40 },
      { item: "fiber", amount: 6, weight: 30 },
      { item: "burner", amount: 6, weight: 30 },
    ],
    xp: 140,
  },
  "response-team": {
    name: "Response team",
    tier: 4,
    lean: "hardening",
    uptime: 800,
    firewall: 0,
    hardening: 22,
    stealth: 0,
    attack: { type: "exploit", everyMs: 4000, min: 95, max: 150, accuracy: 0.75 },
    loot: [
      { item: "coin", amount: 140, weight: 40 },
      { item: "parts", amount: 20, weight: 30 },
      { item: "circuits", amount: 2, weight: 30 },
    ],
    xp: 180,
  },
  // the Archivists, tier 5: sysops
  indexer: {
    name: "Indexer",
    tier: 5,
    lean: "stealth",
    uptime: 1000,
    firewall: 0,
    hardening: 0,
    stealth: 0.5,
    attack: { type: "lure", everyMs: 3000, min: 100, max: 160, accuracy: 0.8 },
    loot: [
      { item: "coin", amount: 200, weight: 40 },
      { item: "data", amount: 40, weight: 30 },
      { item: "drives", amount: 6, weight: 30 },
    ],
    xp: 280,
  },
  sysop: {
    name: "Sysop",
    tier: 5,
    lean: "firewall",
    uptime: 720,
    firewall: 900,
    hardening: 0,
    stealth: 0.05,
    attack: { type: "flood", everyMs: 2000, min: 60, max: 110, accuracy: 0.85 },
    loot: [
      { item: "coin", amount: 200, weight: 40 },
      { item: "data", amount: 40, weight: 30 },
      { item: "circuits", amount: 4, weight: 30 },
    ],
    xp: 280,
  },
  custodian: {
    name: "Custodian",
    tier: 5,
    lean: "hardening",
    uptime: 1500,
    firewall: 0,
    hardening: 32,
    stealth: 0,
    attack: { type: "exploit", everyMs: 4000, min: 170, max: 270, accuracy: 0.75 },
    loot: [
      { item: "coin", amount: 280, weight: 40 },
      { item: "drives", amount: 10, weight: 30 },
      { item: "circuits", amount: 4, weight: 30 },
    ],
    xp: 360,
  },
} as const satisfies Record<string, Hostile>;

export type ForceId = keyof typeof forces;
export const FORCES: Readonly<Record<ForceId, Hostile>> = forces;

type Group = readonly ForceId[];

/** The waves that hold each faction's nodes. */
export const FORCE_GARRISONS: Readonly<Record<FactionId, readonly Group[]>> = {
  commons: [
    ["mesh-runner", "repeater"],
    ["warden", "mesh-runner"],
    ["repeater", "warden", "mesh-runner"],
  ],
  conglomerate: [
    ["auditor", "gatekeeper"],
    ["contractor", "auditor"],
    ["gatekeeper", "contractor", "auditor"],
  ],
  bureau: [
    ["field-agent", "wiretap"],
    ["response-team", "field-agent"],
    ["wiretap", "response-team", "field-agent"],
  ],
  archivists: [
    ["indexer", "sysop"],
    ["custodian", "indexer"],
    ["sysop", "custodian", "indexer"],
  ],
};

/** The waves a faction at war raids your cells with. */
export const FORCE_RAIDS: Readonly<Record<FactionId, readonly Group[]>> = {
  commons: [
    ["mesh-runner", "repeater"],
    ["repeater", "warden"],
  ],
  conglomerate: [
    ["auditor", "gatekeeper"],
    ["gatekeeper", "contractor"],
  ],
  bureau: [
    ["field-agent", "wiretap"],
    ["wiretap", "response-team"],
  ],
  archivists: [
    ["indexer", "sysop"],
    ["sysop", "custodian"],
  ],
};
