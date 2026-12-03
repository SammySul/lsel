// The factions that hold the city's networks, and the names of every node holder.

export type FactionId = "commons" | "conglomerate" | "bureau" | "archivists";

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
