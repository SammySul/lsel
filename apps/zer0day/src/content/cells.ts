// What a cell on a node of yours can be set up to do, and its add-ons.

import type { ItemId, Stack } from "./items.ts";
import { idsOf } from "./table.ts";

/** What a cell is set up to do. It works with nobody assigned. */
export type Specialization = {
  readonly name: string;
  readonly gives: string;
  /** Per trickle: one of each, every 20 seconds at the base rate. */
  readonly yields: readonly ItemId[];
  /** Extra Grow room beds. */
  readonly beds: number;
  /** Extra Fencing runs. */
  readonly runs: number;
  /** Added to how fast bots at home are rebuilt, and Recon works. */
  readonly rebuild: number;
  readonly recon: number;
};

const specs = {
  scrappers: {
    name: "Scrappers",
    gives:
      "A trickle of the node's scrap: e-waste and runoff on the block, cable ends and dead disks on the grid, server scrap on the corporate net, shielded scrap on the state net, tape reels on the deep net, bot shells on the dead net",
    yields: ["e-waste", "runoff"],
    beds: 0,
    runs: 0,
    rebuild: 0,
    recon: 0,
  },
  stall: {
    name: "Stall",
    gives: "A trickle of coin and one more run",
    yields: ["coin"],
    beds: 0,
    runs: 1,
    rebuild: 0,
    recon: 0,
  },
  "grow-op": {
    name: "Grow op",
    gives: "Two more grow beds",
    yields: [],
    beds: 2,
    runs: 0,
    rebuild: 0,
    recon: 0,
  },
  "repair-bench": {
    name: "Repair bench",
    gives: "Bots at home rebuilt half again as fast",
    yields: [],
    beds: 0,
    runs: 0,
    rebuild: 0.5,
    recon: 0,
  },
  "listening-post": {
    name: "Listening post",
    gives: "A trickle of data, and Recon 10% faster",
    yields: ["data"],
    beds: 0,
    runs: 0,
    rebuild: 0,
    recon: 0.1,
  },
} as const satisfies Record<string, Specialization>;

export type SpecId = keyof typeof specs;
export const SPECS: Readonly<Record<SpecId, Specialization>> = specs;
export const SPEC_IDS = idsOf(specs);

/** A cell's add-on, installed from a kit that Build-out makes. */
export type CellAddon = {
  readonly name: string;
  readonly gives: string;
  readonly kit: ItemId;
  /** Added to this cell's output. */
  readonly own: number;
  /** Added to the output of each cell of yours a link away. */
  readonly neighbors: number;
  /** The share of raids on this cell it turns away alone. */
  readonly guard: number;
};

const addons = {
  stash: {
    name: "Stash",
    gives: "Half again its output",
    kit: "stash-kit",
    own: 0.5,
    neighbors: 0,
    guard: 0,
  },
  relay: {
    name: "Relay",
    gives: "A quarter more output for neighboring cells",
    kit: "relay-kit",
    own: 0,
    neighbors: 0.25,
    guard: 0,
  },
  tripwire: {
    name: "Tripwire",
    gives: "Turns half the raids on the cell away alone",
    kit: "tripwire-kit",
    own: 0,
    neighbors: 0,
    guard: 0.5,
  },
} as const satisfies Record<string, CellAddon>;

export type CellAddonId = keyof typeof addons;
export const CELL_ADDONS: Readonly<Record<CellAddonId, CellAddon>> = addons;
export const CELL_ADDON_IDS = idsOf(addons);

export const CELL_SLOTS = 3;

/** Ticks between two trickles at the base rate: 20 seconds. */
export const TRICKLE_TICKS = 100;

/** What Scrappers give on a node of each tier, in place of their own yields. */
export const SCRAP: Readonly<Record<number, readonly ItemId[]>> = {
  1: ["e-waste", "runoff"],
  2: ["cable-ends", "dead-disks"],
  3: ["server-scrap"],
  4: ["shielded-scrap"],
  5: ["tape-reels"],
  6: ["bot-shells"],
};

/** The first specialization is free; changing it costs this. */
export const RESPEC_COST: readonly Stack[] = [{ item: "coin", amount: 200 }];
