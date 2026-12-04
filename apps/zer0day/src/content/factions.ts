// The factions that hold the city's networks, what standing with each opens, and the names of every node holder.

import type { ItemId } from "./items.ts";

export type FactionId = "commons" | "conglomerate" | "bureau" | "archivists";

export const FACTION_IDS: readonly FactionId[] = [
  "commons",
  "conglomerate",
  "bureau",
  "archivists",
];

export type Faction = {
  readonly name: string;
  readonly who: string;
  readonly rival: FactionId;
  /** What they take as a gift. */
  readonly values: ItemId;
  readonly capstone: { readonly name: string; readonly gives: string };
};

export const FACTIONS: Readonly<Record<FactionId, Faction>> = {
  commons: {
    name: "The Commons",
    who: "Squatters, mesh networks and independents.",
    rival: "conglomerate",
    values: "meal",
    capstone: { name: "Open hiring", gives: "One more job at a time" },
  },
  conglomerate: {
    name: "The Conglomerate",
    who: "The company that owns the debt, the grid and most of the wires.",
    rival: "commons",
    values: "chips",
    capstone: { name: "Trade charter", gives: "Every sale pays double" },
  },
  bureau: {
    name: "The Bureau",
    who: "State security, still holding its old networks.",
    rival: "archivists",
    values: "parts",
    capstone: { name: "Black site access", gives: "Botnets take 25% less damage" },
  },
  archivists: {
    name: "The Archivists",
    who: "Leakers and hoarders keeping what was online before the crash.",
    rival: "bureau",
    values: "data",
    capstone: { name: "Bot decoder", gives: "Rogue bots and gangs have a quarter less uptime" },
  },
};

export type RankId = "hostile" | "wary" | "neutral" | "trusted" | "allied";

/** Standing runs from -100 to 100; each rank starts at its `from`. */
export const RANKS: readonly {
  readonly id: RankId;
  readonly name: string;
  readonly from: number;
  readonly opens: string;
}[] = [
  { id: "hostile", name: "Hostile", from: -100, opens: "Nothing: the market is closed" },
  { id: "wary", name: "Wary", from: -49, opens: "The market, at poor prices" },
  { id: "neutral", name: "Neutral", from: -9, opens: "The market and contracts" },
  { id: "trusted", name: "Trusted", from: 25, opens: "Better prices and crew to hire" },
  { id: "allied", name: "Allied", from: 70, opens: "The best prices, the capstone and charters" },
];

/** What a sale pays, and a purchase costs, at each rank. */
export const PRICES: Readonly<Record<RankId, { readonly sell: number; readonly buy: number }>> = {
  hostile: { sell: 0, buy: 0 },
  wary: { sell: 0.8, buy: 1.25 },
  neutral: { sell: 1, buy: 1 },
  trusted: { sell: 1.1, buy: 0.9 },
  allied: { sell: 1.2, buy: 0.8 },
};

/** Standing can't rise past this while you are Allied with the faction's rival. */
export const RIVAL_CAP = 69;

/** Gaining standing with a faction loses its rival this share of the gain. */
export const RIVAL_SHARE = 0.25;

/** A run through a faction's market gains this much standing with it. */
export const RUN_STANDING = 0.5;

/** A gift is ten of what they value; each one in a day is worth less than the one before. */
export const GIFT_AMOUNT = 10;
export const GIFT_STANDING = [3, 2, 1, 1, 0.5] as const;

/** Attacking a faction's node costs this much standing, and starts a war. */
export const WAR_LOSS = 60;

/** Standing a war leaves you at once peace is bought. */
export const PEACE_STANDING = -40;

/** Coin a peace costs, per tier of the faction's nodes. */
export const TRIBUTE_PER_TIER = 300;

/** Charter contracts it takes to make an Allied faction a protectorate. */
export const CHARTERS = 5;

/** Coin each protectorate pays every 20 seconds. */
export const PROTECTORATE_COIN = 5;

/** Who holds a node: you, nobody, the always-hostile gangs and rogue bots, or a faction. */
export type Owner = "you" | "none" | "gangs" | "bots" | FactionId;

export const OWNER_NAMES: Readonly<Record<Owner, string>> = {
  you: "Yours",
  none: "Unclaimed",
  gangs: "Gangs",
  bots: "Rogue bots",
  commons: "The Commons",
  conglomerate: "The Conglomerate",
  bureau: "The Bureau",
  archivists: "The Archivists",
};

/** The six networks, tier 1 to 6: who holds their nodes at the start, and what the nodes are called. */
export const REGIONS: readonly {
  readonly name: string;
  readonly node: string;
  readonly holders: readonly Owner[];
}[] = [
  { name: "The block", node: "Block", holders: ["none", "none", "none", "gangs"] },
  {
    name: "City grid",
    node: "Grid",
    holders: ["commons", "commons", "commons", "commons", "gangs", "gangs"],
  },
  {
    name: "Corporate net",
    node: "Corp",
    holders: ["conglomerate", "conglomerate", "conglomerate", "conglomerate", "gangs", "gangs"],
  },
  {
    name: "State net",
    node: "State",
    holders: ["bureau", "bureau", "bureau", "bureau", "gangs", "gangs"],
  },
  {
    name: "Deep net",
    node: "Deep",
    holders: ["archivists", "archivists", "archivists", "archivists", "bots", "bots"],
  },
  {
    name: "Dead net",
    node: "Dead",
    holders: ["bots", "bots", "bots", "bots", "bots", "bots"],
  },
];
