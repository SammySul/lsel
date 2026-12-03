// The line each event is announced with, if any.

import { ACTIONS } from "../../content/actions.ts";
import { CREW } from "../../content/crew.ts";
import { DEPARTMENTS } from "../../content/departments.ts";
import { numeral, ROOMS } from "../../content/rooms.ts";
import { UNLOCKS } from "../../content/unlocks.ts";
import type { GameEvent } from "../../sim/events.ts";
import { type GameMap, nodeOf } from "../../sim/map.ts";

/** The short line an event is announced with, or null for the many that pass without one. */
export function noticeFor(event: GameEvent, map: GameMap): string | null {
  switch (event.kind) {
    case "level-up":
      return `${DEPARTMENTS[event.department].name} level ${event.level}`;
    case "mastery-step":
      return `${ACTIONS[event.action].name} mastery ${event.level}`;
    case "room-built":
      return `${ROOMS[event.room].name} ${numeral(event.level)} built`;
    case "unlocked":
      return `${UNLOCKS[event.unlock].name} ready`;
    case "crew-joined":
      return `${CREW[event.crew].name} joined the crew`;
    case "node-revealed":
      return `${nodeOf(map, event.node).name} traced`;
    case "node-claimed":
      return `${nodeOf(map, event.node).name} is yours`;
    case "job-started":
    case "job-stopped":
    case "job-waiting":
    case "action-done":
    case "planted":
    case "harvested":
    case "cell-changed":
      return null;
    default: {
      const _exhaustive: never = event;
      return null;
    }
  }
}
