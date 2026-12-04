// Every action a department offers, by id.

import type { Action } from "./action.ts";
import { BOTNET_TOOLS } from "./botnet-tools.ts";
import { CAPSTONES } from "./capstones.ts";
import { DEAD_NET } from "./dead-net.ts";
import { DEEP_NET } from "./deep-net.ts";
import { JOBS } from "./jobs.ts";
import { PROJECTS } from "./projects.ts";
import { ROOM_LEVELS } from "./room-levels.ts";
import { idsOf } from "./table.ts";
import { TIER_GOODS } from "./tier-goods.ts";

export { type Action, isOnce } from "./action.ts";

const table = {
  ...JOBS,
  ...PROJECTS,
  ...ROOM_LEVELS,
  ...DEEP_NET,
  ...DEAD_NET,
  ...BOTNET_TOOLS,
  ...TIER_GOODS,
  ...CAPSTONES,
};

export type ActionId = keyof typeof table;
export const ACTIONS: Readonly<Record<ActionId, Action>> = table;
export const ACTION_IDS = idsOf(table);
