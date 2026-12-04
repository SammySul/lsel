// Draws the floor plan: a cell per room, what is built, and the jobs at work in each.

import { ACTIONS } from "../../content/actions.ts";
import { CREW } from "../../content/crew.ts";
import { ITEM_IDS } from "../../content/items.ts";
import { numeral, ROOMS, type RoomId } from "../../content/rooms.ts";
import { lockerSize } from "../../sim/rules.ts";
import type { Snapshot } from "../../sim/state.ts";
import type { Activity } from "./frame.ts";
import { flicker, type Screen, type Tone } from "./screen.ts";

/** Where each room is on the floor: every room has its place from the start, built or not. Null is the stairwell. */
export const PLAN: readonly (readonly (RoomId | null)[])[] = [
  ["freight-elevator", "closet", "generator", "lockers", "uplink"],
  ["cleanroom", "workbench", "desk", "antenna", "rack-room"],
  ["bunks", "growroom", "faraday-cage", "dead-drop", null],
];

// what a room is called where its full name does not fit
const SHORT: Readonly<Record<RoomId, string>> = {
  closet: "Closet",
  "freight-elevator": "Elevator",
  cleanroom: "Cleanroom",
  bunks: "Bunks",
  generator: "Generator",
  workbench: "Workbench",
  growroom: "Grow room",
  antenna: "Antenna",
  desk: "Dev desk",
  "faraday-cage": "Cage",
  "dead-drop": "Dead drop",
  lockers: "Lockers",
  uplink: "Uplink",
  "rack-room": "Rack room",
};

const PER_ROW = 5;
// what a room is called on a phone, where five to a row leaves seven characters each
const TINY: Readonly<Record<RoomId, string>> = {
  closet: "Closet",
  "freight-elevator": "Lift",
  cleanroom: "Clean",
  bunks: "Bunks",
  generator: "Gen",
  workbench: "Bench",
  growroom: "Grow",
  antenna: "Antenna",
  desk: "Desk",
  "faraday-cage": "Cage",
  "dead-drop": "Drop",
  lockers: "Lockers",
  uplink: "Uplink",
  "rack-room": "Racks",
};

const MIN_WIDTH = 7;
const MAX_WIDTH = 18;
// the scene's clock: a step every quarter second
const STEP_MS = 250;
// share of a bar a runner spends leaving, and the share at which they turn back
const OUT = 0.3;
const BACK = 0.7;
const TYPED = ["make", "git push", "./run.sh", "nmap -sV", "ssh root@", "vim x.c"];
const BAR = 8;
// the longest short name and " III"
const LEVEL_WIDTH = 13;
// the longest job name the list shows whole
const JOB_WIDTH = 20;

export type FloorFrame = {
  readonly state: Snapshot;
  readonly activity: Activity;
  /** The render clock: it drives flicker and nothing else. */
  readonly timeMs: number;
  /** Reduced motion: one settled pose, nothing driven by time. */
  readonly still: boolean;
};

/** One room's inside: `lines` rows of `width` characters under its name. */
type Inside = {
  readonly width: number;
  readonly lines: number;
  readonly step: number;
  put(x: number, line: number, text: string, tone?: Tone): void;
};

const bar = (share: number, width: number) => {
  const filled = Math.min(Math.round(share * width), width);
  return `${"#".repeat(filled)}${".".repeat(width - filled)}`;
};

function trips(inside: Inside, frame: FloorFrame, room: RoomId): void {
  const mine = frame.activity.trips.filter((trip) => trip.room === room);
  mine.forEach(({ progress }, index) => {
    const line = index % inside.lines;
    const far = inside.width - 1;
    if (progress === null) inside.put(0, line, ">", "dim");
    else if (frame.still) inside.put(far, line, ">", "accent");
    else if (progress < OUT) inside.put(Math.round((progress / OUT) * far), line, ">", "accent");
    else if (progress >= BACK) {
      inside.put(Math.round(((1 - progress) / (1 - BACK)) * far), line, "<", "accent");
    } else inside.put(far, line, "·", "dim");
  });
}

/** What shows inside each room, built or being built. */
const INSIDES: Readonly<Record<RoomId, (inside: Inside, frame: FloorFrame) => void>> = {
  closet: (inside) => {
    for (let x = 0; x < inside.width; x++) {
      inside.put(x, 0, flicker(x, inside.step >> 1) > 0.5 ? ":" : ".", "sub");
    }
  },
  "freight-elevator": (inside, frame) => trips(inside, frame, "freight-elevator"),
  generator: (inside) => {
    for (let x = 0; x < inside.width; x++) {
      inside.put(x, 0, (x + inside.step) % 4 < 2 ? "~" : "-", "sub");
    }
  },
  lockers: (inside, { state }) => {
    const size = lockerSize(state);
    const fullest = Math.max(
      0,
      ...ITEM_IDS.filter((item) => item !== "coin").map((item) => (state.items[item] ?? 0) / size),
    );
    inside.put(0, 0, `[${bar(fullest, inside.width - 2)}]`, fullest >= 1 ? "accent" : "sub");
  },
  cleanroom: (inside, { activity }) => {
    if (!activity.running.includes("cleanroom")) return;
    for (let x = 0; x < inside.width; x++) {
      if ((x + inside.step) % 3 === 0) inside.put(x, 0, "~");
    }
  },
  workbench: (inside, { activity }) => {
    if (!activity.running.includes("workbench")) return;
    for (let x = 0; x < inside.width; x++) {
      const spark = flicker(x * 7, inside.step);
      if (spark > 0.7) inside.put(x, 0, spark > 0.85 ? "*" : "'");
    }
  },
  desk: (inside, { activity }) => {
    if (!activity.running.includes("desk")) return;
    const line = TYPED[Math.floor(inside.step / 12) % TYPED.length] ?? "";
    inside.put(0, 0, `> ${line.slice(0, inside.step % 12)}_`.slice(0, inside.width));
  },
  antenna: (inside, { activity }) => {
    if (!activity.running.includes("antenna")) return;
    for (let x = 0; x < inside.width; x++) {
      if ((((x - inside.step) % 4) + 4) % 4 === 0) inside.put(x, 0, ")");
    }
  },
  bunks: (inside, { activity }) => {
    const idle = activity.crew.filter((member) => member.action === null).length;
    for (let i = 0; i < idle; i++) {
      inside.put(i * 2, 0, (i + (inside.step >> 2)) % 2 === 0 ? "z" : "Z", "sub");
    }
  },
  growroom: (inside, { activity }) => {
    const gap = activity.beds.length * 2 - 1 <= inside.width ? 2 : 1;
    activity.beds.forEach((bed, i) => {
      if (bed === null) inside.put(i * gap, 0, "_", "dim");
      else if (bed >= 1) inside.put(i * gap, 0, "Y", "accent");
      else inside.put(i * gap, 0, [".", ",", "i", "Y"][Math.floor(bed * 4)] ?? "Y", "green");
    });
    if (!activity.running.includes("growroom") || inside.lines < 2) return;
    for (let x = 0; x < inside.width; x++) {
      if ((x + inside.step) % 3 === 0) inside.put(x, 1, "~");
    }
  },
  "faraday-cage": (inside, frame) => trips(inside, frame, "faraday-cage"),
  "dead-drop": (inside, frame) => trips(inside, frame, "dead-drop"),
  uplink: (inside, { activity, still }) => {
    activity.botnets.forEach(({ status, bots }, index) => {
      const far = inside.width - 1;
      const at = still ? far >> 1 : inside.step % inside.width;
      // a botnet at home is its bots in a row; out, it is a packet on the wire
      if (status === "home") inside.put(0, index, "o".repeat(bots), "sub");
      else if (status === "out") inside.put(at, index, ">", "accent");
      else if (status === "back") inside.put(far - at, index, "<", "accent");
      else inside.put(0, index, still || inside.step % 2 === 0 ? "> *" : ">  *", "accent");
    });
  },
  "rack-room": (inside, { activity }) => {
    inside.put(0, 0, "#".repeat(activity.rigs), "sub");
  },
};

/** How the plan fits a screen, or null when it is too small for one. */
function fit(screen: Screen, crew: number) {
  const width = Math.min(Math.floor((screen.cols - 1) / PER_ROW) - 1, MAX_WIDTH);
  const height = Math.min(Math.floor((screen.rows - 1) / PLAN.length) - 1, 4);
  if (width < MIN_WIDTH || height < 2) return null;
  const planWidth = PER_ROW * (width + 1) + 1;
  const planHeight = PLAN.length * (height + 1) + 1;
  // the crew's jobs are listed under the plan where there are lines for all of them
  const listed = screen.rows - planHeight - 2 >= crew ? crew : 0;
  const total = planHeight + (listed > 0 ? listed + 2 : 0);
  return {
    width,
    height,
    planWidth,
    planHeight,
    listed,
    x: Math.floor((screen.cols - planWidth) / 2),
    y: Math.floor((screen.rows - total) / 2),
  };
}

function walls(screen: Screen, at: NonNullable<ReturnType<typeof fit>>): void {
  for (let row = 0; row <= PLAN.length; row++) {
    const y = at.y + row * (at.height + 1);
    for (let x = 0; x < at.planWidth; x++) {
      const column = x % (at.width + 1) === 0;
      const edge = x === 0 ? 0 : x === at.planWidth - 1 ? 2 : 1;
      const corners = row === 0 ? "┌┬┐" : row === PLAN.length ? "└┴┘" : "├┼┤";
      screen.put(at.x + x, y, column ? (corners[edge] ?? "┼") : "─", "dim");
    }
    if (row === PLAN.length) break;
    for (let line = 1; line <= at.height; line++) {
      for (let column = 0; column <= PER_ROW; column++) {
        screen.put(at.x + column * (at.width + 1), y + line, "│", "dim");
      }
    }
  }
}

/** The crew and their jobs, one to a line, as a process list. */
function list(screen: Screen, frame: FloorFrame, x: number, y: number, width: number): void {
  screen.put(x, y, "$ ps", "dim");
  frame.activity.crew.forEach((member, i) => {
    const first = (CREW[member.crew].name.split(" ")[0] ?? "").toLowerCase();
    screen.put(x, y + 1 + i, first.slice(0, 7), "sub");
    if (member.action === null) {
      screen.put(x + 8, y + 1 + i, "idle", "dim");
      return;
    }
    const room = Math.min(width - BAR - 11, JOB_WIDTH);
    screen.put(x + 8, y + 1 + i, ACTIONS[member.action].name.slice(0, room));
    const share = member.progress;
    screen.put(
      x + 9 + room,
      y + 1 + i,
      // a still frame is not redrawn as a bar moves, so it says only that the job runs
      share === null ? "waiting" : frame.still ? "working" : `[${bar(share, BAR)}]`,
      share === null ? "dim" : "sub",
    );
  });
}

/** Draws the floor on a screen: the plan, and under it the crew's jobs where they fit. */
export function drawFloor(screen: Screen, frame: FloorFrame): void {
  const at = fit(screen, frame.activity.crew.length);
  if (at === null) return;
  const step = frame.still ? 0 : Math.floor(frame.timeMs / STEP_MS);
  walls(screen, at);
  PLAN.forEach((rooms, row) => {
    rooms.forEach((room, column) => {
      const x = at.x + column * (at.width + 1) + 1;
      const y = at.y + row * (at.height + 1) + 1;
      if (room === null) {
        for (let line = 0; line < at.height; line++) {
          screen.put(x, y + line, "/".repeat(at.width), "dim");
        }
        return;
      }
      const level = frame.state.rooms[room] ?? 0;
      const project = frame.activity.building.find((b) => b.room === room);
      // levels show only where every room has the width for its own
      const mark = level === 0 || at.width < LEVEL_WIDTH ? "" : ` ${numeral(level)}`;
      const full = ROOMS[room].name;
      const short = SHORT[room].length + mark.length <= at.width ? SHORT[room] : TINY[room];
      const name = full.length + mark.length <= at.width ? full : short;
      screen.put(x, y, name.slice(0, at.width), level === 0 ? "dim" : "text");
      screen.put(x + name.length, y, mark, "sub");
      const lines = at.height - 1;
      const inside: Inside = {
        width: at.width,
        lines,
        step,
        put: (dx, line, text, tone) => {
          if (line < lines && dx >= 0)
            screen.put(x + dx, y + 1 + line, text.slice(0, at.width - dx), tone);
        },
      };
      if (level > 0) INSIDES[room](inside, frame);
      if (project !== undefined) {
        // a project takes the room's last line: a bar as far along as it is
        screen.put(x, y + lines, " ".repeat(at.width));
        screen.put(
          x,
          y + lines,
          `[${bar(project.progress, at.width - 2)}]`,
          project.active ? "accent" : "dim",
        );
      }
    });
  });
  if (at.listed > 0) list(screen, frame, at.x, at.y + at.planHeight + 1, at.planWidth);
}
