// The floor's rooms and what each level adds.

import { idsOf } from "./table.ts";

export type Room = {
  readonly name: string;
  /** What each level adds. */
  readonly does: string;
};

const table = {
  closet: { name: "Server closet", does: "Each level lets every other room go one level higher" },
  "freight-elevator": { name: "Freight elevator", does: "Opens Scavenging" },
  cleanroom: { name: "Cleanroom", does: "Opens Cleaning" },
  bunks: { name: "Bunks", does: "One more job at a time, and a new crew member to work it" },
  generator: { name: "Generator", does: "Every job 2% faster" },
  workbench: { name: "Workbench", does: "Opens Hardware" },
  growroom: { name: "Grow room", does: "Opens Hydroponics; two more grow beds" },
  antenna: { name: "Antenna", does: "Opens Recon" },
  desk: { name: "Dev desk", does: "Opens Dev" },
  "faraday-cage": { name: "Faraday cage", does: "Opens Lifting" },
  "dead-drop": { name: "Dead drop", does: "Opens Fencing; one more run at a time" },
  lockers: { name: "Lockers", does: "Space for more of each item" },
  uplink: { name: "Uplink", does: "Opens Botnets" },
  "rack-room": { name: "Rack room", does: "Opens the next class of rig to Build-out" },
} as const satisfies Record<string, Room>;

export type RoomId = keyof typeof table;
export const ROOMS: Readonly<Record<RoomId, Room>> = table;
export const ROOM_IDS = idsOf(table);

/** What the floor has when you find it. */
export const STARTING_ROOMS: Readonly<Partial<Record<RoomId, number>>> = {
  closet: 1,
  "freight-elevator": 1,
  cleanroom: 1,
};

/** How much of each item fits, by Lockers level: coin is not stored, so it has no limit. */
export const LOCKER_SIZES = [500, 1000, 2500, 5000, 10_000, 25_000] as const;

const NUMERALS = ["I", "II", "III", "IV", "V"];

/** Room levels are written I to V. */
export const numeral = (level: number) => NUMERALS[level - 1] ?? String(level);
