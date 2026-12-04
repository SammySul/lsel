// Everything here is read off a game: none of it is stored, so none of it can go stale.

import { ACTION_IDS, ACTIONS, type Action, type ActionId, isOnce } from "../content/actions.ts";
import { CELL_ADDONS, CELL_SLOTS, SCRAP, SPECS, type SpecId } from "../content/cells.ts";
import { CREW, type CrewId } from "../content/crew.ts";
import { BEDS_PER_LEVEL, CROPS, type CropId } from "../content/crops.ts";
import { DEPARTMENTS, type DepartmentId } from "../content/departments.ts";
import {
  CHARTERS,
  type FactionId,
  type Owner,
  PRICES,
  RANKS,
  type RankId,
} from "../content/factions.ts";
import type { ItemId, Stack } from "../content/items.ts";
import { FIREWALL_REGEN, HOP_MS, PATCH_SHARE, type PayloadType } from "../content/ops.ts";
import { LOCKER_SIZES, type RoomId } from "../content/rooms.ts";
import { type Effect, isWork, UNLOCKS, type UnlockId } from "../content/unlocks.ts";
import { LEVELS } from "./levels.ts";
import { HOME, mapOf, type NodeId, nodeOf } from "./map.ts";
import { MASTERY, masteryChance, POOL_CHECKPOINTS, POOL_FILL } from "./mastery.ts";
import type { Snapshot } from "./state.ts";

/** A fed crew member works this much faster. */
export const FED_BONUS = 0.1;

/** Ticks in an hour of work: a plain meal keeps someone fed that long, better ones longer (`MEALS`). */
export const FED_TICKS = 18_000;

/** Each Generator level makes every job this much faster. */
export const GENERATOR_BONUS = 0.02;

export const roomLevel = (state: Snapshot, room: RoomId) => state.rooms[room] ?? 0;

export const owns = (state: Snapshot, unlock: UnlockId) => state.unlocks.includes(unlock);

/** The effects of one kind that the unlocks owned give. */
function effects<K extends Effect["kind"]>(state: Snapshot, kind: K) {
  return state.unlocks.flatMap((unlock) =>
    UNLOCKS[unlock].effects.filter((e): e is Extract<Effect, { kind: K }> => e.kind === kind),
  );
}

const sum = (bonuses: readonly { bonus: number }[]) => bonuses.reduce((t, e) => t + e.bonus, 0);
const product = (all: readonly { factor: number }[]) => all.reduce((t, e) => t * e.factor, 1);

/** One job at first, one more per Bunks level, and one with the Commons' capstone. */
export const crewSlots = (state: Snapshot) =>
  1 + roomLevel(state, "bunks") + (capstone(state, "commons") ? 1 : 0);

/** The nodes that are yours: home, then each cell's, in the order they were taken. */
export const ownedNodes = (state: Snapshot): NodeId[] => [
  HOME,
  ...state.cells.map((cell) => cell.node),
];

export const cellAt = (state: Snapshot, node: NodeId) =>
  state.cells.find((cell) => cell.node === node);

const isYours = (state: Snapshot, node: NodeId) =>
  node === HOME || cellAt(state, node) !== undefined;

export const specTotal = (state: Snapshot, of: "beds" | "runs" | "rebuild" | "recon") =>
  state.cells.reduce((sum, cell) => sum + (cell.spec === null ? 0 : SPECS[cell.spec][of]), 0);

/** Two beds per Grow room level, and two per Grow op cell once there is a Grow room. */
export const bedCount = (state: Snapshot) =>
  roomLevel(state, "growroom") === 0
    ? 0
    : BEDS_PER_LEVEL * roomLevel(state, "growroom") + specTotal(state, "beds");

/** Fencing runs at once: one per Dead drop level and one per Stall. */
export const fencingRuns = (state: Snapshot) =>
  roomLevel(state, "dead-drop") + specTotal(state, "runs");

/** Who holds a node now. */
export function ownerOf(state: Snapshot, node: NodeId): Owner {
  return isYours(state, node) ? "you" : nodeOf(mapOf(state.seed), node).holder;
}

const bordersYours = (state: Snapshot, node: NodeId) =>
  nodeOf(mapOf(state.seed), node).links.some((link) => isYours(state, link));

/** The node the next chart puts on the map: the lowest-numbered hidden one a link from yours. */
export function traceTarget(state: Snapshot): NodeId | undefined {
  return mapOf(state.seed).nodes.find(
    (node) => !state.revealed.includes(node.id) && bordersYours(state, node.id),
  )?.id;
}

/** Whether an implant would take this node: it is on the map, nobody holds it, and it borders yours. */
export const claimable = (state: Snapshot, node: NodeId) =>
  state.revealed.includes(node) && ownerOf(state, node) === "none" && bordersYours(state, node);

export const isFaction = (owner: Owner): owner is FactionId =>
  owner !== "you" && owner !== "none" && owner !== "gangs" && owner !== "bots";

export const standingOf = (state: Snapshot, faction: FactionId) => state.standing[faction] ?? 0;

export function rankOf(state: Snapshot, faction: FactionId): RankId {
  const standing = standingOf(state, faction);
  return RANKS.reduce<RankId>((rank, next) => (standing >= next.from ? next.id : rank), "hostile");
}

/** Whether one of a faction's nodes has been traced: from then on it knows you. */
export const met = (state: Snapshot, faction: FactionId) =>
  state.revealed.some((node) => nodeOf(mapOf(state.seed), node).holder === faction);

/** Whether every node a faction held is yours: it is gone. */
export const conquered = (state: Snapshot, faction: FactionId) =>
  mapOf(state.seed).nodes.every((node) => node.holder !== faction || isYours(state, node.id));

export const atWar = (state: Snapshot, faction: FactionId) => state.wars.includes(faction);

export const protectorate = (state: Snapshot, faction: FactionId) =>
  (state.charters[faction] ?? 0) >= CHARTERS;

/** Whether a faction's capstone works for you: it stands, is at peace, and is Allied or a protectorate. */
export const capstone = (state: Snapshot, faction: FactionId) =>
  !conquered(state, faction) &&
  !atWar(state, faction) &&
  (rankOf(state, faction) === "allied" || protectorate(state, faction));

/** A faction's market is open once one of its nodes is on the map, unless it is gone, at war or Hostile. */
export const marketOpen = (state: Snapshot, faction: FactionId) =>
  met(state, faction) &&
  !conquered(state, faction) &&
  !atWar(state, faction) &&
  rankOf(state, faction) !== "hostile";

/** What an action takes: a purchase costs what the market's rank with you makes it, and a Dev tool what Dev's capstone leaves of its data. */
export function inputsOf(state: Snapshot, action: Action): readonly Stack[] {
  const { market, result, inputs } = action;
  if (action.department === "dev" && result.kind === "unlock") {
    const factor = product(effects(state, "data-cost"));
    return inputs.map((stack) =>
      stack.item === "data" ? { item: "data", amount: Math.round(stack.amount * factor) } : stack,
    );
  }
  if (market === undefined || result.kind !== "items") return inputs;
  const { buy } = PRICES[rankOf(state, market)];
  return inputs.map((stack) =>
    stack.item === "coin" ? { item: "coin", amount: Math.round(stack.amount * buy) } : stack,
  );
}

/** What a sale pays, before its glut: the market's rank, the Conglomerate's charter doubling it, and Fencing's capstone. */
export function saleCoin(state: Snapshot, action: Action, coin: number): number {
  const more = 1 + sum(effects(state, "sale"));
  if (action.market === undefined) return coin * more;
  const doubled = capstone(state, "conglomerate") ? 2 : 1;
  return coin * PRICES[rankOf(state, action.market)].sell * doubled * more;
}

/** How many a bar puts in the lockers for each one its recipe makes. */
export const outputMultiple = (state: Snapshot, action: Action, item: ItemId) =>
  1 +
  sum(effects(state, "yield").filter((e) => e.department === action.department)) +
  (item === "burner" ? sum(effects(state, "burners")) : 0);

/** How many times a loot table is rolled for one haul. */
export const lootRolls = (state: Snapshot) => 1 + sum(effects(state, "rolls"));

/** How much a cell's output is multiplied: its own add-ons, and relays on the cells next to it. */
export function outputBoost(state: Snapshot, node: NodeId): number {
  let boost = 1;
  for (const addon of cellAt(state, node)?.addons ?? []) {
    boost += CELL_ADDONS[addon].own;
  }
  for (const link of nodeOf(mapOf(state.seed), node).links) {
    for (const addon of cellAt(state, link)?.addons ?? []) {
      boost += CELL_ADDONS[addon].neighbors;
    }
  }
  return boost;
}

export function departmentOpen(state: Snapshot, department: DepartmentId): boolean {
  const { needs } = DEPARTMENTS[department];
  if (needs.kind === "room") return roomLevel(state, needs.room) >= needs.level;
  return effects(state, "open").some((e) => e.department === department);
}

export const departmentLevel = (state: Snapshot, department: DepartmentId) =>
  LEVELS.levelOf(state.xp[department] ?? 0);

/** What the crew other than `crew` are working on. */
const othersWork = (state: Snapshot, crew: CrewId | null) =>
  state.crew.flatMap((c) => {
    const job = state.jobs[c];
    return c === crew || job === undefined ? [] : [job.action];
  });

/** Whether someone works in a department now. */
export const working = (state: Snapshot, department: DepartmentId) =>
  othersWork(state, null).some((id) => ACTIONS[id].department === department);

/** Whether the crew can work a tier's resources: always on the block; above, with a node of yours there, a protectorate there, or scavenging rights from a faction there that trusts you. */
export function access(state: Snapshot, tier: number): boolean {
  if (tier <= 1) return true;
  return mapOf(state.seed).nodes.some((node) => {
    if (node.tier !== tier) return false;
    if (isYours(state, node.id)) return true;
    const { holder } = node;
    if (!isFaction(holder) || conquered(state, holder) || atWar(state, holder)) return false;
    const rank = rankOf(state, holder);
    return protectorate(state, holder) || rank === "trusted" || rank === "allied";
  });
}

/** Whether a crop can be planted: Hydroponics is at its level and the crew can work its tier. */
export const cropOpen = (state: Snapshot, crop: CropId) =>
  departmentLevel(state, "hydroponics") >= CROPS[crop].level && access(state, CROPS[crop].tier);

/** What a cell yields every trickle: Scrappers give the scrap of their node's tier. */
export function yieldsOf(state: Snapshot, node: NodeId, spec: SpecId): readonly ItemId[] {
  if (spec !== "scrappers") return SPECS[spec].yields;
  const { tier } = nodeOf(mapOf(state.seed), node);
  return SCRAP[tier] ?? SPECS[spec].yields;
}

/** Whether an action is listed: a room level only while it is next, and an unlock until it is owned. */
export function actionShown(state: Snapshot, id: ActionId): boolean {
  const { department, result, requires, market, room } = ACTIONS[id];
  if (!departmentOpen(state, department)) return false;
  if (room !== undefined && roomLevel(state, room) < (ACTIONS[id].roomLevel ?? 1)) return false;
  if (requires?.some((unlock) => !owns(state, unlock))) return false;
  if (market !== undefined && !marketOpen(state, market)) return false;
  if (result.kind === "room") return roomLevel(state, result.room) === result.level - 1;
  if (result.kind === "unlock") return !owns(state, result.unlock);
  return true;
}

/** Why a listed action cannot be assigned yet, or null when it can. */
export function actionLock(
  state: Snapshot,
  id: ActionId,
):
  | { kind: "level"; level: number }
  | { kind: "closet"; level: number }
  | { kind: "traced" }
  | { kind: "access"; tier: number }
  | null {
  const { department, level, result, tier } = ACTIONS[id];
  if (departmentLevel(state, department) < level) return { kind: "level", level };
  if (tier !== undefined && !access(state, tier)) return { kind: "access", tier };
  if (result.kind === "reveal" && traceTarget(state) === undefined) return { kind: "traced" };
  // the Server closet gates the level of every other room
  if (result.kind === "room" && result.room !== "closet") {
    if (roomLevel(state, "closet") < result.level) return { kind: "closet", level: result.level };
  }
  return null;
}

/** Whether `crew` can be put on an action now: it is open to them, a slot is free, and Fencing has a route free. */
export function canAssign(state: Snapshot, crew: CrewId, id: ActionId): boolean {
  const current = state.jobs[crew];
  if (!state.crew.includes(crew) || current?.action === id) return false;
  if (!actionShown(state, id) || actionLock(state, id) !== null) return false;
  const others = othersWork(state, crew);
  if (current === undefined && others.length >= crewSlots(state)) return false;
  const trading = others.filter((other) => ACTIONS[other].department === "fencing").length;
  if (ACTIONS[id].department === "fencing" && trading >= fencingRuns(state)) return false;
  // one person per project
  return !(isOnce(ACTIONS[id]) && others.includes(id));
}

/** The stacks of a cost that are still lacking, with the amount short of each. */
export function missing(state: Snapshot, cost: readonly Stack[]): Stack[] {
  return cost
    .map(({ item, amount }) => ({ item, amount: amount - (state.items[item] ?? 0) }))
    .filter((stack) => stack.amount > 0);
}

export const missingInputs = (state: Snapshot, action: Action) =>
  missing(state, inputsOf(state, action));

/** How much of each item fits in the lockers. */
export const lockerSize = (state: Snapshot): number =>
  LOCKER_SIZES[roomLevel(state, "lockers")] ?? LOCKER_SIZES[5];

/** How many more of an item fit; a stock above the limit, from before there was one, has none. */
export function space(state: Snapshot, item: ItemId): number {
  if (item === "coin") return Number.POSITIVE_INFINITY;
  return Math.max(lockerSize(state) - (state.items[item] ?? 0), 0);
}

/** The stacks that do not fit in the lockers whole. */
export const noSpace = (state: Snapshot, stacks: readonly Stack[]): Stack[] =>
  stacks.filter(({ item, amount }) => space(state, item) < amount);

/** What an action makes that has no space left: a job that would make it waits. */
export function fullOutputs(state: Snapshot, action: Action): Stack[] {
  const { result } = action;
  if (result.kind === "items") return noSpace(state, result.outputs);
  if (result.kind === "loot") return noSpace(state, result.table);
  return [];
}

export const masteryLevel = (state: Snapshot, id: ActionId) =>
  MASTERY.levelOf(state.mastery[id] ?? 0);

/** Whether an action can be mastered: it repeats, and its department's mastery does something for it. */
export function masterable(id: ActionId): boolean {
  const action = ACTIONS[id];
  const style = DEPARTMENTS[action.department].mastery;
  if (style === null || isOnce(action)) return false;
  return style !== "extra-coin" || action.result.kind === "sale";
}

export const poolCap = (department: DepartmentId) =>
  POOL_FILL *
  ACTION_IDS.filter((id) => ACTIONS[id].department === department && masterable(id)).length *
  MASTERY.total;

/** How full a department's mastery pool is, 0 to 1. */
export function poolShare(state: Snapshot, department: DepartmentId): number {
  const cap = poolCap(department);
  return cap === 0 ? 0 : Math.min((state.pool[department] ?? 0) / cap, 1);
}

function poolBonus(state: Snapshot, department: DepartmentId, kind: "speed" | "chance"): number {
  const share = poolShare(state, department);
  let bonus = 0;
  for (const checkpoint of POOL_CHECKPOINTS) {
    if (checkpoint.kind === kind && share >= checkpoint.share) bonus += checkpoint.bonus;
  }
  return bonus;
}

/** How fast a crew member works an action: 1 is the action's own duration, and bonuses add up. */
export function speedOf(state: Snapshot, crew: CrewId, id: ActionId): number {
  const { department } = ACTIONS[id];
  const { specialty } = CREW[crew];
  const own = specialty.department === "all" || specialty.department === department;
  const pace = product(effects(state, "pace").filter((e) => isWork(ACTIONS[id], e.work)));
  return (
    (1 +
      (own ? specialty.bonus : 0) +
      ((state.fed[crew] ?? 0) > 0 ? FED_BONUS : 0) +
      GENERATOR_BONUS * roomLevel(state, "generator") +
      sum(effects(state, "speed").filter((e) => e.department === department)) +
      (department === "recon" ? specTotal(state, "recon") : 0) +
      poolBonus(state, department, "speed")) *
    pace
  );
}

/** How fast beds grow: 1 is the crop's own time. */
export const growthSpeed = (state: Snapshot) => 1 + sum(effects(state, "growth"));

export const replants = (state: Snapshot) => effects(state, "auto-replant").length > 0;

/** What Dev's tools add to a payload type's damage multiplier. */
export const damageBonus = (state: Snapshot, type: PayloadType) =>
  sum(effects(state, "damage").filter((e) => e.type === type));

/** The share of a bot's uptime a patch gives back. */
export const patchShare = (state: Snapshot) => PATCH_SHARE + sum(effects(state, "patch"));

/** How long a hop takes, each way. */
export const hopMs = (state: Snapshot) => Math.round(HOP_MS * (1 - sum(effects(state, "hop"))));

/** How fast bots at home are rebuilt: 1 is whole in `REBUILD_MS`. */
export const rebuildSpeed = (state: Snapshot) =>
  1 + specTotal(state, "rebuild") + sum(effects(state, "rebuild"));

/** The share of a bot's full firewall that comes back each second. */
export const firewallRegen = (state: Snapshot) => FIREWALL_REGEN + sum(effects(state, "firewall"));

/** Add-on slots in every cell. */
export const cellSlots = (state: Snapshot) => CELL_SLOTS + effects(state, "cell-slot").length;

/** The chance that a finished bar pays its department's mastery bonus. */
export function bonusChance(state: Snapshot, id: ActionId): number {
  if (!masterable(id)) return 0;
  const { department } = ACTIONS[id];
  const factor = product(effects(state, "chance").filter((e) => e.department === department));
  const chance = masteryChance(masteryLevel(state, id)) + poolBonus(state, department, "chance");
  return Math.min(chance * factor, 1);
}

/** Pool XP it costs to raise an item's mastery by one level, or null at the cap. */
export function poolCost(state: Snapshot, id: ActionId): number | null {
  const next = MASTERY.toReachNext(masteryLevel(state, id));
  return next === null ? null : next - (state.mastery[id] ?? 0);
}
