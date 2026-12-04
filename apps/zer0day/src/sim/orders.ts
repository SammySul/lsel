// What the player tells a botnet: add and fit bots, arrange them, send them out, call them home.

import {
  type DefenseId,
  PATCH_LEVELS,
  PAYLOADS,
  type PayloadId,
  RIGS,
  type RigId,
} from "../content/ops.ts";
import { botSlots, launchBlock, route } from "./botnets.ts";
import { type GameEvent, NO_EVENTS } from "./events.ts";
import { startWar } from "./factions.ts";
import type { NodeId } from "./map.ts";
import { hopMs, isFaction, ownerOf } from "./rules.ts";
import type { Botnet, GameState, OpKind } from "./state.ts";
import { give, pay } from "./stock.ts";

export type Order =
  | { kind: "add-bot"; botnet: number; rig: RigId }
  /** Into `slot` when given, swapping what is there; else into the next free one. */
  | { kind: "fit"; botnet: number; bot: number; item: PayloadId | DefenseId; slot?: number }
  | { kind: "unfit"; botnet: number; bot: number; item: PayloadId | DefenseId }
  | { kind: "move-bot"; botnet: number; bot: number; by: -1 | 1 }
  | { kind: "launch"; botnet: number; op: OpKind; node: NodeId }
  | { kind: "recall"; botnet: number }
  | { kind: "set-patch"; share: number };

const isPayload = (item: PayloadId | DefenseId): item is PayloadId => item in PAYLOADS;

const changed = (botnet: number): readonly GameEvent[] => [{ kind: "botnet-changed", botnet }];

/** A botnet that is home: gear changes hands only there. */
const home = (state: GameState, index: number): Botnet | undefined => {
  const botnet = state.botnets[index];
  return botnet?.op === null ? botnet : undefined;
};

function addBot(state: GameState, index: number, rig: RigId): readonly GameEvent[] {
  const botnet = home(state, index);
  if (botnet === undefined || botnet.bots.length >= botSlots(state)) return NO_EVENTS;
  if (!pay(state, [{ item: rig, amount: 1 }])) return NO_EVENTS;
  const { uptime, firewall } = RIGS[rig];
  botnet.bots.push({ rig, payloads: [], defenses: [], uptime, firewall, patchMs: 0 });
  return changed(index);
}

/** Fits a piece from the lockers; with every slot taken, the last one fitted goes back to make room. */
function fit(
  state: GameState,
  index: number,
  at: number,
  item: PayloadId | DefenseId,
  slot: number | undefined,
): readonly GameEvent[] {
  const bot = home(state, index)?.bots[at];
  if (bot === undefined || !pay(state, [{ item, amount: 1 }])) return NO_EVENTS;
  if (isPayload(item)) {
    const there = slot === undefined ? undefined : bot.payloads[slot];
    if (slot !== undefined && there !== undefined) {
      give(state, there.id, 1);
      bot.payloads[slot] = { id: item, cooldownMs: PAYLOADS[item].everyMs };
      return changed(index);
    }
    if (bot.payloads.length >= RIGS[bot.rig].payloads) {
      const out = bot.payloads.pop();
      if (out !== undefined) give(state, out.id, 1);
    }
    bot.payloads.push({ id: item, cooldownMs: PAYLOADS[item].everyMs });
  } else {
    const there = slot === undefined ? undefined : bot.defenses[slot];
    if (slot !== undefined && there !== undefined) {
      give(state, there, 1);
      bot.defenses[slot] = item;
      return changed(index);
    }
    if (bot.defenses.length >= RIGS[bot.rig].defenses) {
      const out = bot.defenses.pop();
      if (out !== undefined) give(state, out, 1);
    }
    bot.defenses.push(item);
  }
  return changed(index);
}

function unfit(
  state: GameState,
  index: number,
  at: number,
  item: PayloadId | DefenseId,
): readonly GameEvent[] {
  const bot = home(state, index)?.bots[at];
  if (bot === undefined) return NO_EVENTS;
  const fitted = isPayload(item)
    ? bot.payloads.findIndex((payload) => payload.id === item)
    : bot.defenses.indexOf(item);
  if (fitted < 0) return NO_EVENTS;
  if (isPayload(item)) bot.payloads.splice(fitted, 1);
  else bot.defenses.splice(fitted, 1);
  give(state, item, 1);
  return changed(index);
}

function moveBot(state: GameState, index: number, at: number, by: -1 | 1): readonly GameEvent[] {
  const bots = state.botnets[index]?.bots;
  const bot = bots?.[at];
  const other = bots?.[at + by];
  if (bots === undefined || bot === undefined || other === undefined) return NO_EVENTS;
  bots[at] = other;
  bots[at + by] = bot;
  return changed(index);
}

/** Sends a botnet out: a burner for each hop, taken as it leaves. */
function launch(state: GameState, index: number, kind: OpKind, node: NodeId): readonly GameEvent[] {
  const botnet = state.botnets[index];
  const hops = route(state, node)?.length;
  if (botnet === undefined || hops === undefined) return NO_EVENTS;
  if (launchBlock(state, index, kind, node) !== null) return NO_EVENTS;
  if (!pay(state, [{ item: "burner", amount: hops }])) return NO_EVENTS;
  for (const bot of botnet.bots) {
    for (const payload of bot.payloads) payload.cooldownMs = PAYLOADS[payload.id].everyMs;
  }
  botnet.op = { kind, node, phase: "out", hops, waitMs: hops * hopMs(state), wave: 0, foes: [] };
  const events: GameEvent[] = [{ kind: "botnet-launched", botnet: index, node }];
  const owner = ownerOf(state, node);
  if (kind === "garrison" && isFaction(owner)) startWar(state, owner, events);
  return events;
}

/** Turns a botnet around: from a fight the whole way home, from the way out only as far as it got. */
function recall(state: GameState, index: number): readonly GameEvent[] {
  const op = state.botnets[index]?.op;
  if (op === undefined || op === null || op.phase === "back") return NO_EVENTS;
  const way = op.hops * hopMs(state);
  op.waitMs = op.phase === "out" ? Math.max(way - op.waitMs, 0) : way;
  op.phase = "back";
  op.foes = [];
  return [{ kind: "botnet-recalled", botnet: index }];
}

/** Changes a botnet as the player asked. A piece that is not there, or a botnet that is out, changes nothing. */
export function order(state: GameState, command: Order): readonly GameEvent[] {
  switch (command.kind) {
    case "add-bot":
      return addBot(state, command.botnet, command.rig);
    case "fit":
      return fit(state, command.botnet, command.bot, command.item, command.slot);
    case "unfit":
      return unfit(state, command.botnet, command.bot, command.item);
    case "move-bot":
      return moveBot(state, command.botnet, command.bot, command.by);
    case "launch":
      return launch(state, command.botnet, command.op, command.node);
    case "recall":
      return recall(state, command.botnet);
    case "set-patch":
      if (!PATCH_LEVELS.some((level) => level === command.share)) return NO_EVENTS;
      state.patchAt = command.share;
      return NO_EVENTS;
    default: {
      const _exhaustive: never = command;
      return NO_EVENTS;
    }
  }
}
