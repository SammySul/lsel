// The crew the floor can take in, where each comes from, and the one thing each is better at.

import type { DepartmentId } from "./departments.ts";
import type { FactionId } from "./factions.ts";
import { idsOf } from "./table.ts";

/** Each crew member is better at one thing. */
export type Specialty = {
  readonly kind: "speed";
  readonly department: DepartmentId | "all";
  readonly bonus: number;
};

/** How someone joins: on the floor at the start, with a Bunks level, hired from a faction at Trusted, or through an event. */
export type Origin =
  | { readonly kind: "start" }
  | { readonly kind: "bunks" }
  | { readonly kind: "hire"; readonly faction: FactionId; readonly coin: number }
  | { readonly kind: "event" };

export type CrewMember = {
  readonly name: string;
  readonly bio: string;
  readonly from: Origin;
  readonly specialty: Specialty;
};

const hire = (faction: FactionId, coin: number): Origin => ({ kind: "hire", faction, coin });

const table = {
  "ana-petrov": {
    name: "Ana Petrov",
    bio: "Was on the floor before you were. Fixes whatever is nearest.",
    from: { kind: "start" },
    specialty: { kind: "speed", department: "all", bonus: 0.03 },
  },
  "ines-duarte": {
    name: "Ines Duarte",
    bio: "Picked the Commons' dumps until they ran dry.",
    from: { kind: "bunks" },
    specialty: { kind: "speed", department: "scavenging", bonus: 0.1 },
  },
  "tomas-greer": {
    name: "Tomas Greer",
    bio: "Builds it once.",
    from: { kind: "bunks" },
    specialty: { kind: "speed", department: "buildout", bonus: 0.1 },
  },
  "carla-voss": {
    name: "Carla Voss",
    bio: "Left the Conglomerate with its cleanroom manuals.",
    from: { kind: "bunks" },
    specialty: { kind: "speed", department: "cleaning", bonus: 0.1 },
  },
  "bea-lindqvist": {
    name: "Bea Lindqvist",
    bio: "Grew lettuce in a parking garage for three winters.",
    from: hire("commons", 400),
    specialty: { kind: "speed", department: "hydroponics", bonus: 0.15 },
  },
  "sam-oyelaran": {
    name: "Sam Oyelaran",
    bio: "Knows which doors were never wired.",
    from: hire("commons", 400),
    specialty: { kind: "speed", department: "breakins", bonus: 0.1 },
  },
  "yusra-haddad": {
    name: "Yusra Haddad",
    bio: "Ran a trading desk. Still counts in basis points.",
    from: hire("conglomerate", 900),
    specialty: { kind: "speed", department: "fencing", bonus: 0.1 },
  },
  "dev-malhotra": {
    name: "Dev Malhotra",
    bio: "Reworked boards for a repair chain that no longer exists.",
    from: hire("conglomerate", 900),
    specialty: { kind: "speed", department: "hardware", bonus: 0.1 },
  },
  "jun-sato": {
    name: "Jun Sato",
    bio: "Was an analyst. Doesn't say for whom.",
    from: hire("bureau", 1400),
    specialty: { kind: "speed", department: "buildout", bonus: 0.15 },
  },
  "marek-bilal": {
    name: "Marek Bilal",
    bio: "Wrote payloads on a government salary.",
    from: hire("bureau", 1400),
    specialty: { kind: "speed", department: "hardware", bonus: 0.15 },
  },
  "ruth-adeyemi": {
    name: "Ruth Adeyemi",
    bio: "Kept a mirror of everything she ever read.",
    from: hire("archivists", 2000),
    specialty: { kind: "speed", department: "dev", bonus: 0.1 },
  },
  "leo-fontaine": {
    name: "Leo Fontaine",
    bio: "Can hear a carrier signal through a wall.",
    from: hire("archivists", 2000),
    specialty: { kind: "speed", department: "recon", bonus: 0.15 },
  },
  "olu-bright": {
    name: "Olu Bright",
    bio: "Has a phone for every pocket.",
    from: { kind: "event" },
    specialty: { kind: "speed", department: "lifting", bonus: 0.15 },
  },
  "pat-hollis": {
    name: "Pat Hollis",
    bio: "Sleeps in the dumps. Likes it there.",
    from: { kind: "event" },
    specialty: { kind: "speed", department: "scavenging", bonus: 0.15 },
  },
} as const satisfies Record<string, CrewMember>;

export type CrewId = keyof typeof table;
export const CREW: Readonly<Record<CrewId, CrewMember>> = table;
export const CREW_IDS = idsOf(table);

export const STARTING_CREW: CrewId = "ana-petrov";

/** Each Bunks level brings the next of these for free. */
export const BUNKS_RECRUITS: readonly CrewId[] = ["ines-duarte", "tomas-greer", "carla-voss"];
