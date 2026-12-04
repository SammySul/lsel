// What each faction asks for in its contracts, and what a contract pays.

import type { FactionId } from "./factions.ts";
import type { ItemId } from "./items.ts";

export type ContractType = "delivery" | "scan" | "build";

/** A hand-over a faction may ask for: between `min` and `max` of an item, at `coin` each. */
export type Ask = {
  readonly type: ContractType;
  readonly item: ItemId;
  readonly min: number;
  readonly max: number;
  readonly coin: number;
};

export const ASKS: Readonly<Record<FactionId, readonly Ask[]>> = {
  commons: [
    { type: "delivery", item: "meal", min: 10, max: 30, coin: 14 },
    { type: "delivery", item: "water", min: 20, max: 60, coin: 5 },
    { type: "build", item: "parts", min: 10, max: 30, coin: 10 },
    { type: "scan", item: "data", min: 20, max: 60, coin: 4 },
  ],
  conglomerate: [
    { type: "delivery", item: "chips", min: 30, max: 90, coin: 5 },
    { type: "delivery", item: "parts", min: 20, max: 50, coin: 13 },
    { type: "build", item: "board", min: 1, max: 2, coin: 500 },
    { type: "scan", item: "data", min: 40, max: 100, coin: 4 },
  ],
  bureau: [
    { type: "delivery", item: "patch", min: 5, max: 15, coin: 30 },
    { type: "build", item: "ping-flood", min: 1, max: 3, coin: 160 },
    { type: "build", item: "packet-filter", min: 1, max: 2, coin: 220 },
    { type: "scan", item: "data", min: 60, max: 150, coin: 5 },
  ],
  archivists: [
    { type: "scan", item: "data", min: 80, max: 200, coin: 5 },
    { type: "delivery", item: "drives", min: 5, max: 15, coin: 25 },
    { type: "build", item: "relay-kit", min: 1, max: 1, coin: 600 },
    { type: "delivery", item: "fiber", min: 5, max: 15, coin: 30 },
  ],
};

/** Standing a finished contract gains: hand-overs a little, bounties more, charters most. */
export const CONTRACT_STANDING = { delivery: 3, scan: 3, build: 4, bounty: 5, charter: 8 } as const;

/** Offers each faction keeps open at a time; a charter comes on top at Allied. */
export const OFFERS = 3;

/** A bounty asks for this many of one hostile, and pays this much coin for each. */
export const BOUNTY_COUNT: readonly [number, number] = [5, 15];
export const BOUNTY_COIN = 25;

/** The tokens each faction pays a bounty in, spent at its market. */
export const TOKENS = {
  commons: "commons-tokens",
  conglomerate: "conglomerate-tokens",
  bureau: "bureau-tokens",
  archivists: "archivists-tokens",
} as const satisfies Record<FactionId, ItemId>;

/** A bounty pays about a token for every five hostiles it asks for. */
export const bountyTokens = (amount: number) => Math.max(Math.round(amount / 5), 1);

/** New offers for a faction cost this. */
export const REROLL_COST = 50;

/** A charter asks for this many of what the faction values, more for each one done before. */
export const CHARTER_AMOUNT = 100;
export const CHARTER_COIN = 400;
