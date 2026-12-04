// What Build-out and Dev make: the floor's rooms level by level, kits, rigs, and the tools Dev writes.

import { type Action, MINUTE, of, one } from "./action.ts";
import type { Stack } from "./items.ts";
import type { RoomId } from "./rooms.ts";
import type { UnlockId } from "./unlocks.ts";

function build(opts: {
  room: RoomId;
  tier: number;
  name: string;
  level: number;
  minutes: number;
  inputs: Stack[];
}): Action {
  return {
    name: opts.name,
    department: "buildout",
    level: opts.level,
    durationMs: opts.minutes * MINUTE,
    inputs: opts.inputs,
    // half an XP per second of building
    xp: opts.minutes * 30,
    result: { kind: "room", room: opts.room, level: opts.tier },
  };
}

export function tool(opts: {
  unlock: UnlockId;
  name: string;
  level: number;
  minutes: number;
  data: number;
  requires?: UnlockId[];
  room?: RoomId;
}): Action {
  return {
    name: opts.name,
    department: "dev",
    level: opts.level,
    ...(opts.requires === undefined ? {} : { requires: opts.requires }),
    ...(opts.room === undefined ? {} : { room: opts.room }),
    durationMs: opts.minutes * MINUTE,
    inputs: of([opts.data, "data"]),
    xp: opts.minutes * 30,
    result: { kind: "unlock", unlock: opts.unlock },
  };
}

export const PROJECTS = {
  "bunks-1": build({
    room: "bunks",
    tier: 1,
    name: "Bunks I",
    level: 1,
    minutes: 8,
    inputs: of([25, "chips"], [15, "water"]),
  }),
  "workbench-1": build({
    room: "workbench",
    tier: 1,
    name: "Workbench I",
    level: 1,
    minutes: 5,
    inputs: of([10, "chips"], [10, "water"]),
  }),
  "lockers-1": build({
    room: "lockers",
    tier: 1,
    name: "Lockers I",
    level: 10,
    minutes: 10,
    inputs: of([15, "chips"], [10, "water"]),
  }),
  "generator-1": build({
    room: "generator",
    tier: 1,
    name: "Generator I",
    level: 5,
    minutes: 15,
    inputs: of([30, "chips"], [15, "water"]),
  }),
  "growroom-1": build({
    room: "growroom",
    tier: 1,
    name: "Grow room I",
    level: 6,
    minutes: 15,
    inputs: of([10, "parts"], [20, "chips"], [20, "water"]),
  }),
  "antenna-1": build({
    room: "antenna",
    tier: 1,
    name: "Antenna I",
    level: 3,
    minutes: 5,
    inputs: of([10, "parts"], [15, "chips"]),
  }),
  "desk-1": build({
    room: "desk",
    tier: 1,
    name: "Dev desk I",
    level: 10,
    minutes: 25,
    inputs: of([30, "parts"], [30, "chips"], [10, "water"]),
  }),
  "faraday-cage-1": build({
    room: "faraday-cage",
    tier: 1,
    name: "Faraday cage I",
    level: 12,
    minutes: 30,
    inputs: of([40, "parts"], [40, "chips"]),
  }),
  "dead-drop-1": build({
    room: "dead-drop",
    tier: 1,
    name: "Dead drop I",
    level: 14,
    minutes: 30,
    inputs: of([30, "parts"], [40, "chips"]),
  }),
  "uplink-1": build({
    room: "uplink",
    tier: 1,
    name: "Uplink I",
    level: 6,
    minutes: 6,
    inputs: of([10, "parts"], [20, "chips"]),
  }),
  "rack-room-1": build({
    room: "rack-room",
    tier: 1,
    name: "Rack room I",
    level: 7,
    minutes: 6,
    inputs: of([15, "parts"], [15, "chips"]),
  }),
  implant: {
    name: "Implant",
    department: "buildout",
    level: 18,
    durationMs: 10 * MINUTE,
    inputs: of([10, "parts"], [20, "chips"]),
    xp: 300,
    result: one("implant"),
  },
  "stash-kit": {
    name: "Stash kit",
    department: "buildout",
    level: 20,
    durationMs: 8 * MINUTE,
    inputs: of([15, "parts"], [20, "chips"]),
    xp: 240,
    result: one("stash-kit"),
  },
  "relay-kit": {
    name: "Relay kit",
    department: "buildout",
    level: 22,
    durationMs: 8 * MINUTE,
    inputs: of([20, "parts"], [10, "chips"]),
    xp: 240,
    result: one("relay-kit"),
  },
  "tripwire-kit": {
    name: "Tripwire kit",
    department: "buildout",
    level: 19,
    durationMs: 6 * MINUTE,
    inputs: of([10, "parts"], [10, "chips"], [2, "burner"]),
    xp: 180,
    result: one("tripwire-kit"),
  },
  board: {
    name: "Board",
    department: "buildout",
    level: 7,
    room: "rack-room",
    durationMs: 5 * MINUTE,
    inputs: of([10, "parts"], [10, "chips"]),
    xp: 150,
    result: one("board"),
  },
  "rack-room-2": build({
    room: "rack-room",
    tier: 2,
    name: "Rack room II",
    level: 20,
    minutes: 60,
    inputs: of([50, "fiber"], [25, "drives"]),
  }),
  laptop: {
    name: "Laptop",
    department: "buildout",
    level: 20,
    room: "rack-room",
    roomLevel: 2,
    durationMs: 15 * MINUTE,
    inputs: of([10, "circuits"], [20, "parts"]),
    xp: 450,
    result: one("laptop"),
  },
  tower: {
    name: "Tower",
    department: "buildout",
    level: 30,
    room: "rack-room",
    roomLevel: 3,
    durationMs: 20 * MINUTE,
    inputs: of([10, "controllers"], [30, "parts"]),
    xp: 650,
    result: one("tower"),
  },
  "closet-2": build({
    room: "closet",
    tier: 2,
    name: "Server closet II",
    level: 15,
    minutes: 120,
    inputs: of([60, "fiber"], [30, "drives"]),
  }),
  "bunks-2": build({
    room: "bunks",
    tier: 2,
    name: "Bunks II",
    level: 15,
    minutes: 60,
    inputs: of([40, "fiber"], [20, "drives"]),
  }),
  "generator-2": build({
    room: "generator",
    tier: 2,
    name: "Generator II",
    level: 15,
    minutes: 90,
    inputs: of([50, "fiber"], [25, "drives"]),
  }),
  "lockers-2": build({
    room: "lockers",
    tier: 2,
    name: "Lockers II",
    level: 15,
    minutes: 45,
    inputs: of([30, "fiber"], [20, "drives"]),
  }),
  "uplink-2": build({
    room: "uplink",
    tier: 2,
    name: "Uplink II",
    level: 20,
    minutes: 75,
    inputs: of([50, "fiber"], [25, "drives"], [10, "circuits"]),
  }),
  "closet-3": build({
    room: "closet",
    tier: 3,
    name: "Server closet III",
    level: 30,
    minutes: 240,
    inputs: of([120, "server-boards"], [60, "coolant"]),
  }),
  "bunks-3": build({
    room: "bunks",
    tier: 3,
    name: "Bunks III",
    level: 30,
    minutes: 120,
    inputs: of([80, "server-boards"], [40, "coolant"]),
  }),
  "generator-3": build({
    room: "generator",
    tier: 3,
    name: "Generator III",
    level: 30,
    minutes: 180,
    inputs: of([100, "server-boards"], [50, "coolant"]),
  }),
  "lockers-3": build({
    room: "lockers",
    tier: 3,
    name: "Lockers III",
    level: 30,
    minutes: 90,
    inputs: of([60, "server-boards"], [40, "coolant"]),
  }),
  "rack-room-3": build({
    room: "rack-room",
    tier: 3,
    name: "Rack room III",
    level: 35,
    minutes: 120,
    inputs: of([100, "server-boards"], [50, "coolant"], [20, "controllers"]),
  }),
  "uplink-3": build({
    room: "uplink",
    tier: 3,
    name: "Uplink III",
    level: 33,
    minutes: 150,
    inputs: of([100, "server-boards"], [50, "coolant"], [20, "controllers"]),
  }),
  mainframe: {
    name: "Mainframe",
    department: "buildout",
    level: 75,
    room: "rack-room",
    roomLevel: 5,
    durationMs: 60 * MINUTE,
    inputs: of([10, "core-arrays"], [100, "parts"]),
    xp: 4000,
    result: one("mainframe"),
  },
  "dump-map": tool({
    unlock: "dump-map",
    name: "dump-m4p.kml",
    level: 1,
    minutes: 4,
    data: 30,
  }),
  "reflow-profile": tool({
    unlock: "reflow-profile",
    name: "refl0w.cfg",
    level: 1,
    minutes: 4,
    data: 30,
  }),
  "grow-lights": tool({
    unlock: "grow-lights",
    name: "gr0w-l1ghts.ino",
    level: 2,
    minutes: 5,
    data: 40,
  }),
  jigs: tool({ unlock: "jigs", name: "j1gs.stl", level: 3, minutes: 5, data: 40 }),
  "capture-filters": tool({
    unlock: "capture-filters",
    name: "f1lters.pcap",
    level: 3,
    minutes: 5,
    data: 40,
  }),
  "door-codes": tool({
    unlock: "door-codes",
    name: "d00r-c0des.txt",
    level: 4,
    minutes: 6,
    data: 50,
  }),
  "auto-replant": tool({
    unlock: "auto-replant",
    name: "repl4nt.cron",
    level: 5,
    minutes: 10,
    data: 80,
    requires: ["grow-lights"],
  }),
  "floor-plan": tool({
    unlock: "floor-plan",
    name: "fl00rplan.dwg",
    level: 5,
    minutes: 10,
    data: 80,
    requires: ["jigs"],
  }),
} as const satisfies Record<string, Action>;
