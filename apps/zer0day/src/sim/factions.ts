// Standing with the factions, their contracts and bounties, gifts, hiring, war and peace.

import {
  ASKS,
  BOUNTY_COIN,
  BOUNTY_COUNT,
  bountyTokens,
  CHARTER_AMOUNT,
  CHARTER_COIN,
  CONTRACT_STANDING,
  OFFERS,
  REROLL_COST,
  TOKENS,
} from "../content/contracts.ts";
import { CREW, type CrewId } from "../content/crew.ts";
import {
  CHARTERS,
  FACTION_IDS,
  FACTIONS,
  type FactionId,
  GIFT_AMOUNT,
  GIFT_STANDING,
  PEACE_STANDING,
  RIVAL_CAP,
  RIVAL_SHARE,
  TRIBUTE_PER_TIER,
  WAR_LOSS,
} from "../content/factions.ts";
import { SWEEPS } from "../content/ops.ts";
import { opsAt, route } from "./botnets.ts";
import type { GameEvent } from "./events.ts";
import { mapOf } from "./map.ts";
import { nextRandom } from "./rng.ts";
import {
  atWar,
  capstone,
  conquered,
  marketOpen,
  protectorate,
  rankOf,
  standingOf,
} from "./rules.ts";
import type { Contract, GameState, Snapshot } from "./state.ts";
import { give, pay } from "./stock.ts";
import { TICK_MS } from "./time.ts";

/** A day of play, in ticks: offers and gifts renew once a day. */
export const DAY_TICKS = (24 * 60 * 60 * 1000) / TICK_MS;

const clamp = (n: number) => Math.min(Math.max(n, -100), 100);

/** Standing can't change once a faction is gone or a protectorate. */
const fixed = (state: Snapshot, faction: FactionId) =>
  conquered(state, faction) || protectorate(state, faction);

function shift(state: GameState, faction: FactionId, amount: number, events: GameEvent[]): void {
  if (fixed(state, faction)) return;
  const before = rankOf(state, faction);
  let next = clamp(standingOf(state, faction) + amount);
  const rival = FACTIONS[faction].rival;
  if (amount > 0 && rankOf(state, rival) === "allied") next = Math.min(next, RIVAL_CAP);
  state.standing[faction] = Math.round(next * 100) / 100;
  const after = rankOf(state, faction);
  if (after !== before) events.push({ kind: "rank-changed", faction, rank: after });
}

/** Changes standing with a faction; a gain also costs its rival a quarter of it. */
export function gainStanding(
  state: GameState,
  faction: FactionId,
  amount: number,
  events: GameEvent[],
): void {
  shift(state, faction, amount, events);
  if (amount > 0) shift(state, FACTIONS[faction].rival, -amount * RIVAL_SHARE, events);
}

/** Whether a faction offers contracts: its market is open and it is at least Neutral. */
const offering = (state: Snapshot, faction: FactionId) =>
  marketOpen(state, faction) && rankOf(state, faction) !== "wary";

type Dice = () => number;

/** Offers roll their own dice, from the game's seed and the moment: what a faction offers never moves a fight's rolls. */
function dice(state: Snapshot, faction: FactionId): Dice {
  let rng =
    Math.imul(state.seed ^ (state.ticks + 1), 2654435761) ^
    ((FACTION_IDS.indexOf(faction) + 1) * 7919) ^
    state.contracts.length;
  return () => {
    const next = nextRandom(rng);
    rng = next.rng;
    return next.value;
  };
}

const between = (random: Dice, [min, max]: readonly [number, number]) =>
  min + Math.floor(random() * (max - min + 1));

/** A bounty on a hostile a sweep meets on a traced node the botnets can reach. */
function rollBounty(state: GameState, faction: FactionId, random: Dice): Contract | null {
  const nodes = state.revealed.filter(
    (node) => opsAt(state, node).includes("sweep") && route(state, node) !== null,
  );
  const node = nodes[Math.floor(random() * nodes.length)];
  if (node === undefined) return null;
  const groups = SWEEPS[mapOf(state.seed).nodes[node]?.tier ?? 0] ?? [];
  const kinds = [...new Set(groups.flat())];
  const hostile = kinds[Math.floor(random() * kinds.length)];
  if (hostile === undefined) return null;
  const amount = between(random, BOUNTY_COUNT);
  return { kind: "bounty", faction, hostile, node, amount, coin: amount * BOUNTY_COIN };
}

/** One new offer: a hand-over from the faction's asks, or a bounty once there is an Uplink. */
function roll(state: GameState, faction: FactionId): Contract {
  const random = dice(state, faction);
  const asks = ASKS[faction];
  if (state.botnets.length > 0 && random() < 0.25) {
    const bounty = rollBounty(state, faction, random);
    if (bounty !== null) return bounty;
  }
  const ask = asks[Math.floor(random() * asks.length)] ?? asks[0];
  if (ask === undefined) throw new Error(`${faction} asks for nothing`);
  const amount = between(random, [ask.min, ask.max]);
  return { kind: ask.type, faction, item: ask.item, amount, coin: amount * ask.coin };
}

function charter(state: Snapshot, faction: FactionId): Contract {
  const done = state.charters[faction] ?? 0;
  return {
    kind: "charter",
    faction,
    item: FACTIONS[faction].values,
    amount: CHARTER_AMOUNT * (done + 1),
    coin: CHARTER_COIN * (done + 1),
  };
}

/** Keeps every faction's offers as its standing says: three while it deals with you, and a charter while Allied. */
export function fitContracts(state: GameState): void {
  const day = Math.floor(state.ticks / DAY_TICKS);
  if (day !== state.day) {
    state.day = day;
    state.gifts = {};
    state.contracts = state.contracts.filter((c) => c.kind === "charter");
  }
  for (const faction of FACTION_IDS) {
    const open = offering(state, faction);
    const ours = state.contracts.filter((c) => c.faction === faction);
    if (!open) {
      if (ours.length > 0) state.contracts = state.contracts.filter((c) => c.faction !== faction);
      continue;
    }
    const regular = ours.filter((c) => c.kind !== "charter").length;
    for (let i = regular; i < OFFERS; i++) state.contracts.push(roll(state, faction));
    const wantsCharter = rankOf(state, faction) === "allied" && !protectorate(state, faction);
    const hasCharter = ours.some((c) => c.kind === "charter");
    if (wantsCharter && !hasCharter) state.contracts.push(charter(state, faction));
    if (!wantsCharter && hasCharter) {
      state.contracts = state.contracts.filter(
        (c) => c.faction !== faction || c.kind !== "charter",
      );
    }
  }
}

function paid(state: GameState, contract: Contract, events: GameEvent[]): void {
  give(state, "coin", contract.coin);
  gainStanding(state, contract.faction, CONTRACT_STANDING[contract.kind], events);
  events.push({ kind: "contract-done", faction: contract.faction });
}

/** Hands over what an offer asks, or takes on its bounty when no other is being worked. */
export function fulfill(state: GameState, index: number, events: GameEvent[]): boolean {
  const contract = state.contracts[index];
  if (contract === undefined) return false;
  if (contract.kind === "bounty") {
    if (state.bounty !== null) return false;
    state.bounty = { ...contract, beaten: 0 };
  } else {
    if (!pay(state, [{ item: contract.item, amount: contract.amount }])) return false;
    paid(state, contract, events);
    if (contract.kind === "charter") {
      const done = (state.charters[contract.faction] ?? 0) + 1;
      state.charters[contract.faction] = done;
      if (done >= CHARTERS) events.push({ kind: "protectorate", faction: contract.faction });
    }
  }
  state.contracts.splice(index, 1);
  fitContracts(state);
  return true;
}

/** Counts a beaten hostile toward the bounty, and pays it once there are enough. */
export function countBounty(
  state: GameState,
  hostile: string,
  node: number,
  events: GameEvent[],
): void {
  const { bounty } = state;
  if (bounty === null || bounty.hostile !== hostile || bounty.node !== node) return;
  bounty.beaten++;
  if (bounty.beaten < bounty.amount) return;
  state.bounty = null;
  paid(state, bounty, events);
  give(state, TOKENS[bounty.faction], bountyTokens(bounty.amount));
}

/** Drops the bounty being worked, for nothing. */
export function dropBounty(state: GameState): boolean {
  if (state.bounty === null) return false;
  state.bounty = null;
  return true;
}

/** New offers from a faction, for coin. */
export function reroll(state: GameState, faction: FactionId): boolean {
  if (!offering(state, faction) || !pay(state, [{ item: "coin", amount: REROLL_COST }])) {
    return false;
  }
  state.contracts = state.contracts.filter((c) => c.faction !== faction || c.kind === "charter");
  fitContracts(state);
  return true;
}

/** What the next gift to a faction today is worth. */
export const giftWorth = (state: Snapshot, faction: FactionId) =>
  GIFT_STANDING[Math.min(state.gifts[faction] ?? 0, GIFT_STANDING.length - 1)] ?? 0;

export function gift(state: GameState, faction: FactionId, events: GameEvent[]): boolean {
  if (!marketOpen(state, faction) || fixed(state, faction)) return false;
  if (!pay(state, [{ item: FACTIONS[faction].values, amount: GIFT_AMOUNT }])) return false;
  gainStanding(state, faction, giftWorth(state, faction), events);
  state.gifts[faction] = (state.gifts[faction] ?? 0) + 1;
  return true;
}

/** Whether a crew member can be hired now: from a faction you are Trusted by, and not on the floor yet. */
export function hireable(state: Snapshot, crew: CrewId): boolean {
  const { from } = CREW[crew];
  if (from.kind !== "hire" || state.crew.includes(crew)) return false;
  const rank = rankOf(state, from.faction);
  return marketOpen(state, from.faction) && (rank === "trusted" || rank === "allied");
}

export function hire(state: GameState, crew: CrewId, events: GameEvent[]): boolean {
  const { from } = CREW[crew];
  if (from.kind !== "hire" || !hireable(state, crew)) return false;
  if (!pay(state, [{ item: "coin", amount: from.coin }])) return false;
  state.crew.push(crew);
  events.push({ kind: "crew-joined", crew });
  return true;
}

/** The tier of a faction's nodes, which sets its tribute. */
export const factionTier = (state: Snapshot, faction: FactionId) =>
  mapOf(state.seed).nodes.find((node) => node.holder === faction)?.tier ?? 1;

export const tribute = (state: Snapshot, faction: FactionId) =>
  TRIBUTE_PER_TIER * factionTier(state, faction);

/** Attacking a faction's node: a large loss, and war until peace is bought. */
export function startWar(state: GameState, faction: FactionId, events: GameEvent[]): void {
  if (atWar(state, faction) || conquered(state, faction)) return;
  state.wars.push(faction);
  shift(state, faction, -WAR_LOSS, events);
  state.contracts = state.contracts.filter((c) => c.faction !== faction);
  events.push({ kind: "war-started", faction });
}

export function makePeace(state: GameState, faction: FactionId, events: GameEvent[]): boolean {
  if (!atWar(state, faction)) return false;
  if (!pay(state, [{ item: "coin", amount: tribute(state, faction) }])) return false;
  state.wars = state.wars.filter((f) => f !== faction);
  state.standing[faction] = Math.max(standingOf(state, faction), PEACE_STANDING);
  events.push({ kind: "peace", faction });
  return true;
}

/** A war ends when the faction has no node left: it is gone. */
export function endConquered(state: GameState, events: GameEvent[]): void {
  for (const faction of state.wars) {
    if (!conquered(state, faction)) continue;
    state.wars = state.wars.filter((f) => f !== faction);
    events.push({ kind: "conquered", faction });
  }
}

export { capstone };
