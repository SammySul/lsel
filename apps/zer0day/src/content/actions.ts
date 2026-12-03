// Every action a department offers, by id.

import type { Action } from "./action.ts";
import { JOBS } from "./jobs.ts";
import { PROJECTS } from "./projects.ts";
import { idsOf } from "./table.ts";

export { type Action, isOnce } from "./action.ts";

const table = { ...JOBS, ...PROJECTS };

export type ActionId = keyof typeof table;
export const ACTIONS: Readonly<Record<ActionId, Action>> = table;
export const ACTION_IDS = idsOf(table);
