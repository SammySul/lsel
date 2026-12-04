// What the running jobs make the scene show, and the same in words.

import { ACTION_IDS, ACTIONS, type ActionId } from "../../content/actions.ts";
import { CREW, type CrewId } from "../../content/crew.ts";
import { CROPS } from "../../content/crops.ts";
import { DEPARTMENTS, type DepartmentId } from "../../content/departments.ts";
import { RIG_IDS } from "../../content/ops.ts";
import { numeral, ROOMS, type RoomId } from "../../content/rooms.ts";
import { mapOf, nodeOf } from "../../sim/map.ts";
import { speedOf } from "../../sim/rules.ts";
import type { Snapshot } from "../../sim/state.ts";

/** The room a department's crew leave the floor through and come back to. */
const DOORS: Readonly<Partial<Record<DepartmentId, RoomId>>> = {
  scavenging: "freight-elevator",
  breakins: "freight-elevator",
  lifting: "faraday-cage",
  fencing: "dead-drop",
};

/** What the running jobs make the scene show. Every job shows up, and only running jobs do. */
export type Activity = {
  /** Everyone on the roster, in order: their job and how far along its bar is, null while it waits. */
  readonly crew: readonly {
    readonly crew: CrewId;
    readonly action: ActionId | null;
    readonly progress: number | null;
  }[];
  /** Jobs done off the floor, by the room they leave through; `progress` is null while one waits, so its runner stays in. */
  readonly trips: readonly {
    readonly crew: CrewId;
    readonly action: ActionId;
    readonly room: RoomId;
    readonly progress: number | null;
  }[];
  /** Rooms with someone working inside. */
  readonly running: readonly RoomId[];
  /** How grown each bed is, 0 to 1, or null when it is empty. */
  readonly beds: readonly (number | null)[];
  /** Room projects and how far along each is: `active` ones have someone on them, the others are paused. */
  readonly building: readonly {
    readonly room: RoomId;
    readonly progress: number;
    readonly active: boolean;
  }[];
  /** Each botnet: where it is, and how many bots it has. */
  readonly botnets: readonly {
    readonly status: "home" | "out" | "fight" | "back";
    readonly bots: number;
  }[];
  /** Rigs built: the bots, and the boards still in the lockers. */
  readonly rigs: number;
};

/** The scene's activity for a game, `sinceTickMs` after its last tick. */
export function activityOf(state: Snapshot, sinceTickMs: number): Activity {
  const crew: { crew: CrewId; action: ActionId | null; progress: number | null }[] = [];
  const trips: { crew: CrewId; action: ActionId; room: RoomId; progress: number | null }[] = [];
  const running: RoomId[] = [];
  const building: { room: RoomId; progress: number; active: boolean }[] = [];
  for (const member of state.crew) {
    const job = state.jobs[member];
    if (job === undefined) {
      crew.push({ crew: member, action: null, progress: null });
      continue;
    }
    const action = ACTIONS[job.action];
    const working = job.phase === "working";
    const done = job.progressMs + sinceTickMs * speedOf(state, member, job.action);
    const progress = working ? Math.min(done / action.durationMs, 1) : null;
    crew.push({ crew: member, action: job.action, progress });
    const door = DOORS[action.department];
    if (action.result.kind === "room") {
      if (progress !== null) building.push({ room: action.result.room, progress, active: true });
    } else if (door !== undefined) {
      trips.push({ crew: member, action: job.action, room: door, progress });
    } else if (working) {
      // a tool such as the badge cloner is built at the Workbench, one of Dev's at the Dev desk
      const { needs } = DEPARTMENTS[action.department];
      if (needs.kind === "room" && !running.includes(needs.room)) running.push(needs.room);
    }
  }
  for (const id of ACTION_IDS) {
    const { result, durationMs } = ACTIONS[id];
    const paused = state.projects[id];
    if (paused !== undefined && result.kind === "room") {
      building.push({ room: result.room, progress: paused / durationMs, active: false });
    }
  }
  const beds = state.beds.map((bed) =>
    bed === null ? null : Math.min(bed.progressMs / CROPS[bed.crop].growMs, 1),
  );
  const botnets = state.botnets.map(({ bots, op }) => ({
    status: op?.phase ?? ("home" as const),
    bots: bots.length,
  }));
  const rigs =
    botnets.reduce((sum, botnet) => sum + botnet.bots, 0) +
    RIG_IDS.reduce((sum, rig) => sum + (state.items[rig] ?? 0), 0);
  return { crew, trips, running, beds, building, botnets, rigs };
}

const RUNNING: Readonly<Partial<Record<RoomId, string>>> = {
  cleanroom: "The cleanroom is running.",
  workbench: "The workbench is in use.",
  growroom: "Someone is cooking in the grow room.",
  antenna: "The antenna is sweeping.",
  desk: "The dev desk is in use.",
};

const AWAY: Readonly<Partial<Record<DepartmentId, string>>> = {
  breakins: "is out on a break-in",
  lifting: "is out lifting handsets",
  fencing: "is on a fencing run",
};

/** The scene in words, for anyone who cannot see it: nothing is shown only in the picture. */
export function describeScene(state: Snapshot): string {
  const { trips, running, beds, building } = activityOf(state, 0);
  const map = mapOf(state.seed);
  const lines = ["The floor plan."];
  for (const trip of trips) {
    const { name } = CREW[trip.crew];
    const action = ACTIONS[trip.action];
    const away = AWAY[action.department] ?? `is out at the ${action.name.toLowerCase()}`;
    lines.push(
      trip.progress === null
        ? `${name} waits by the ${ROOMS[trip.room].name.toLowerCase()}.`
        : `${name} ${away}.`,
    );
  }
  for (const room of running) {
    const line = RUNNING[room];
    if (line !== undefined) lines.push(line);
  }
  const growing = beds.filter((bed) => bed !== null).length;
  if (growing > 0) lines.push(growing === 1 ? "1 bed is growing." : `${growing} beds are growing.`);
  for (const { room, active } of building) {
    const level = numeral((state.rooms[room] ?? 0) + 1);
    lines.push(`${ROOMS[room].name} ${level} is ${active ? "being built" : "half built"}.`);
  }
  for (const { op } of state.botnets) {
    if (op === null) continue;
    const { name } = nodeOf(map, op.node);
    lines.push(
      op.phase === "out"
        ? `A botnet is on its way to ${name}.`
        : op.phase === "back"
          ? `A botnet is on its way home from ${name}.`
          : `A botnet is fighting at ${name}.`,
    );
  }
  return lines.join(" ");
}
