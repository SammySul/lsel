// What the player can do (assign crew, plant, claim a node, set up a cell, order a botnet) as changes to the game state.

import { ACTIONS, type ActionId, isOnce } from "../content/actions.ts";
import { CELL_ADDONS, type CellAddonId, RESPEC_COST, type SpecId } from "../content/cells.ts";
import type { CrewId } from "../content/crew.ts";
import { CROPS, type CropId } from "../content/crops.ts";
import type { FactionId } from "../content/factions.ts";
import type { StoryId } from "../content/stories.ts";
import { type GameEvent, NO_EVENTS } from "./events.ts";
import { dropBounty, fulfill, gift, hire, makePeace, reroll } from "./factions.ts";
import type { NodeId } from "./map.ts";
import { isMasteryStep, MASTERY } from "./mastery.ts";
import { type Order, order } from "./orders.ts";
import {
  canAssign,
  cellSlots,
  claimable,
  cropOpen,
  inputsOf,
  masterable,
  poolCost,
} from "./rules.ts";
import type { GameState } from "./state.ts";
import { fitBeds, give, pay } from "./stock.ts";
import { choose } from "./stories.ts";

export type Command =
  | { kind: "assign"; crew: CrewId; action: ActionId }
  | { kind: "unassign"; crew: CrewId }
  | { kind: "spend-pool"; action: ActionId }
  | { kind: "plant"; bed: number; crop: CropId }
  | { kind: "claim"; node: NodeId }
  | { kind: "specialize"; node: NodeId; spec: SpecId }
  | { kind: "install"; node: NodeId; addon: CellAddonId }
  /** Hands over what a contract asks, or takes on its bounty. */
  | { kind: "fulfill"; contract: number }
  | { kind: "drop-bounty" }
  | { kind: "reroll"; faction: FactionId }
  | { kind: "gift"; faction: FactionId }
  | { kind: "hire"; crew: CrewId }
  | { kind: "peace"; faction: FactionId }
  | { kind: "choose"; story: StoryId; choice: number }
  | Order;

/** Takes a crew member off their job: a started bar gives its inputs back, a once-made project keeps its progress. */
function release(state: GameState, crew: CrewId): boolean {
  const job = state.jobs[crew];
  if (job === undefined) return false;
  const action = ACTIONS[job.action];
  if (job.phase === "working") {
    if (isOnce(action)) state.projects[job.action] = job.progressMs;
    else for (const { item, amount } of inputsOf(state, action)) give(state, item, amount);
  }
  delete state.jobs[crew];
  return true;
}

function assign(state: GameState, crew: CrewId, id: ActionId): readonly GameEvent[] {
  if (!canAssign(state, crew, id)) return NO_EVENTS;
  release(state, crew);
  const resumed = state.projects[id];
  delete state.projects[id];
  state.jobs[crew] =
    resumed === undefined
      ? { action: id, progressMs: 0, phase: "new" }
      : { action: id, progressMs: resumed, phase: "working" };
  return [{ kind: "job-started", crew, action: id }];
}

function spendPool(state: GameState, id: ActionId): readonly GameEvent[] {
  const action = ACTIONS[id];
  const cost = poolCost(state, id);
  const pool = state.pool[action.department] ?? 0;
  if (!masterable(id)) return NO_EVENTS;
  if (cost === null || pool < cost) return NO_EVENTS;
  state.pool[action.department] = pool - cost;
  state.mastery[id] = (state.mastery[id] ?? 0) + cost;
  const level = MASTERY.levelOf(state.mastery[id] ?? 0);
  return isMasteryStep(level) ? [{ kind: "mastery-step", action: id, level }] : NO_EVENTS;
}

const CLAIM_COST = [{ item: "implant", amount: 1 }] as const;

function claim(state: GameState, node: NodeId): readonly GameEvent[] {
  if (!claimable(state, node) || !pay(state, CLAIM_COST)) return NO_EVENTS;
  state.cells.push({ node, spec: null, addons: [], stored: 0 });
  return [{ kind: "node-claimed", node }];
}

/** Sets what a cell does: free the first time, for coin after. Beds follow the number of Grow ops. */
function specialize(state: GameState, node: NodeId, spec: SpecId): readonly GameEvent[] {
  const cell = state.cells.find((o) => o.node === node);
  if (cell === undefined || cell.spec === spec) return NO_EVENTS;
  if (cell.spec !== null && !pay(state, RESPEC_COST)) return NO_EVENTS;
  cell.spec = spec;
  cell.stored = 0;
  fitBeds(state);
  return [{ kind: "cell-changed", node }];
}

function install(state: GameState, node: NodeId, addon: CellAddonId): readonly GameEvent[] {
  const cell = state.cells.find((o) => o.node === node);
  if (cell === undefined || cell.addons.length >= cellSlots(state)) return NO_EVENTS;
  if (!pay(state, [{ item: CELL_ADDONS[addon].kit, amount: 1 }])) return NO_EVENTS;
  cell.addons.push(addon);
  return [{ kind: "cell-changed", node }];
}

function plant(state: GameState, bed: number, crop: CropId): readonly GameEvent[] {
  if (state.beds[bed] !== null || !cropOpen(state, crop) || !pay(state, CROPS[crop].cost)) {
    return NO_EVENTS;
  }
  state.beds[bed] = { crop, progressMs: 0 };
  return [{ kind: "planted", bed, crop }];
}

/** Runs a dealing with a faction or the inbox; one that took place says so, so the interface hears it. */
function done(run: (events: GameEvent[]) => boolean): readonly GameEvent[] {
  const events: GameEvent[] = [];
  if (!run(events)) return NO_EVENTS;
  return events.length > 0 ? events : [{ kind: "dealt" }];
}

/** Changes the game as the player asked. Returns what happened; a command that cannot apply changes nothing. */
export function apply(state: GameState, command: Command): readonly GameEvent[] {
  switch (command.kind) {
    case "assign":
      return assign(state, command.crew, command.action);
    case "unassign":
      return release(state, command.crew)
        ? [{ kind: "job-stopped", crew: command.crew }]
        : NO_EVENTS;
    case "spend-pool":
      return spendPool(state, command.action);
    case "claim":
      return claim(state, command.node);
    case "specialize":
      return specialize(state, command.node, command.spec);
    case "install":
      return install(state, command.node, command.addon);
    case "plant":
      return plant(state, command.bed, command.crop);
    case "fulfill":
      return done((events) => fulfill(state, command.contract, events));
    case "drop-bounty":
      return done(() => dropBounty(state));
    case "reroll":
      return done(() => reroll(state, command.faction));
    case "gift":
      return done((events) => gift(state, command.faction, events));
    case "hire":
      return done((events) => hire(state, command.crew, events));
    case "peace":
      return done((events) => makePeace(state, command.faction, events));
    case "choose":
      return done((events) => choose(state, command.story, command.choice, events));
    default:
      return order(state, command);
  }
}
