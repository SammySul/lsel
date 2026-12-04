// The floor's rooms from level IV up, built from the state net's materials and past.

import { type Action, of } from "./action.ts";
import { build } from "./projects.ts";

export const ROOM_LEVELS = {
  "closet-4": build({
    room: "closet",
    tier: 4,
    name: "Server closet IV",
    level: 45,
    minutes: 360,
    inputs: of([180, "shielding"], [90, "filters"]),
  }),
  "bunks-4": build({
    room: "bunks",
    tier: 4,
    name: "Bunks IV",
    level: 45,
    minutes: 180,
    inputs: of([120, "shielding"], [60, "filters"]),
  }),
  "generator-4": build({
    room: "generator",
    tier: 4,
    name: "Generator IV",
    level: 45,
    minutes: 270,
    inputs: of([150, "shielding"], [75, "filters"]),
  }),
  "lockers-4": build({
    room: "lockers",
    tier: 4,
    name: "Lockers IV",
    level: 45,
    minutes: 135,
    inputs: of([90, "shielding"], [60, "filters"]),
  }),
  "rack-room-4": build({
    room: "rack-room",
    tier: 4,
    name: "Rack room IV",
    level: 89,
    minutes: 180,
    inputs: of([150, "shielding"], [75, "filters"], [30, "power-supplies"]),
  }),
  "uplink-4": build({
    room: "uplink",
    tier: 4,
    name: "Uplink IV",
    level: 48,
    minutes: 225,
    inputs: of([150, "shielding"], [75, "filters"], [30, "power-supplies"]),
  }),
} as const satisfies Record<string, Action>;
