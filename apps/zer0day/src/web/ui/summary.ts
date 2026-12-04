// The lines of the While you were away panel.

import { CREW } from "../../content/crew.ts";
import { DEPARTMENTS } from "../../content/departments.ts";
import { SKILLS, VAULTS } from "../../content/ops.ts";
import { numeral, ROOMS } from "../../content/rooms.ts";
import { UNLOCKS } from "../../content/unlocks.ts";
import { type GameMap, nodeOf } from "../../sim/map.ts";
import type { Summary } from "../../sim/summary.ts";
import { names, stacks } from "./format.ts";

/** The "While you were away" panel's lines, most telling first. */
export function summaryLines(summary: Summary, map: GameMap): string[] {
  const gained = summary.items.filter((i) => i.change > 0);
  const used = summary.items.filter((i) => i.change < 0);
  return [
    ...summary.rooms.map(({ room, level }) => `${ROOMS[room].name} ${numeral(level)} built`),
    ...summary.unlocks.map((unlock) => `${UNLOCKS[unlock].name} ready`),
    ...summary.crew.map((crew) => `${CREW[crew].name} joined the crew`),
    ...summary.claimed.map((node) => `${nodeOf(map, node).name} is yours`),
    ...summary.vaults.map((vault) => `${VAULTS[vault].name} cleared`),
    ...summary.traced.map((node) => `${nodeOf(map, node).name} traced`),
    ...summary.levels.map(
      ({ department, from, to }) => `${DEPARTMENTS[department].name} level ${from} to ${to}`,
    ),
    ...summary.skills.map(({ skill, from, to }) => `${SKILLS[skill]} level ${from} to ${to}`),
    ...(gained.length > 0
      ? [`Made ${stacks(gained.map(({ item, change }) => ({ item, amount: change })))}`]
      : []),
    ...(used.length > 0
      ? [`Used ${stacks(used.map(({ item, change }) => ({ item, amount: -change })))}`]
      : []),
    ...(summary.full.length > 0
      ? [`The lockers are full of ${names(summary.full.map((item) => ({ item, amount: 0 })))}`]
      : []),
  ];
}
