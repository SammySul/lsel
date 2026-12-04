// A tick of every botnet: the way out, the fight on the node, patches, loot, and rebuilding at home.

import {
  type Attack,
  DAMAGE_PER_LEVEL,
  DEFENSE_PER_LEVEL,
  edge,
  FIREWALL_REGEN,
  HOSTILES,
  PATCH_EVERY_MS,
  PAYLOADS,
  REBUILD_MS,
  REST_MS,
  type SkillId,
  SWEEPS,
  VAULTS,
  XP_PER_DAMAGE,
} from "../content/ops.ts";
import { type BotStats, botnetCount, botStats, skillLevel, vaultAt, wavesOf } from "./botnets.ts";
import type { GameEvent } from "./events.ts";
import { capstone, countBounty, endConquered } from "./factions.ts";
import { LEVELS } from "./levels.ts";
import { mapOf, nodeOf } from "./map.ts";
import { pick, random } from "./roll.ts";
import { cellAt, damageBonus, firewallRegen, hopMs, patchShare, rebuildSpeed } from "./rules.ts";
import type { Bot, Botnet, Foe, GameState, Op } from "./state.ts";
import { give, store } from "./stock.ts";
import { TICK_MS } from "./time.ts";

const perTick = (regen: number) => (regen * TICK_MS) / 1000;
const HOSTILE_REGEN = perTick(FIREWALL_REGEN);

function gainSkill(state: GameState, skill: SkillId, xp: number, events: GameEvent[]): void {
  const before = state.ops[skill] ?? 0;
  state.ops[skill] = before + xp;
  const level = LEVELS.levelOf(before + xp);
  if (level > LEVELS.levelOf(before)) events.push({ kind: "skill-up", skill, level });
}

/** One attack on a target: a roll to land it, a roll for how hard. Returns what it took off. */
function strike(
  state: GameState,
  attack: Attack,
  scale: number,
  target: { uptime: number; firewall: number },
  stats: Pick<BotStats, "hardening" | "stealth" | "lean">,
): number {
  if (random(state) >= attack.accuracy * (1 - stats.stealth)) return 0;
  const rolled = attack.min + random(state) * (attack.max - attack.min);
  const damage = Math.max(
    Math.round(rolled * edge(attack.type, stats.lean) * scale) - stats.hardening,
    1,
  );
  const before = target.firewall + target.uptime;
  // the firewall takes it first, and what is left over goes to uptime
  const blocked = Math.min(target.firewall, damage);
  target.firewall -= blocked;
  target.uptime = Math.max(target.uptime - (damage - blocked), 0);
  return before - target.firewall - target.uptime;
}

/** The group an op meets next: its next wave, or for a sweep one of the tier's at random. */
function spawn(state: GameState, op: Op): Foe[] {
  const waves = wavesOf(state, op);
  const sweeps = SWEEPS[nodeOf(mapOf(state.seed), op.node).tier] ?? [];
  const group = waves === null ? sweeps[Math.floor(random(state) * sweeps.length)] : waves[op.wave];
  // the Archivists' decoder takes a quarter off every hostile
  const decoded = capstone(state, "archivists") ? 0.75 : 1;
  return (group ?? []).map((kind) => ({
    kind,
    uptime: Math.round(HOSTILES[kind].uptime * decoded),
    firewall: HOSTILES[kind].firewall,
    cooldownMs: HOSTILES[kind].attack.everyMs,
  }));
}

function comeHome(state: GameState, op: Op): void {
  op.phase = "back";
  op.foes = [];
  op.waitMs = op.hops * hopMs(state);
}

/** A beaten group pays its loot and Command XP; the last wave of a garrison or a vault pays what it was for. */
function won(state: GameState, index: number, op: Op, events: GameEvent[]): void {
  let xp = 0;
  for (const foe of op.foes) {
    const { item, amount } = pick(state, HOSTILES[foe.kind].loot);
    store(state, item, amount);
    xp += HOSTILES[foe.kind].xp;
    countBounty(state, foe.kind, op.node, events);
    if (!state.beaten.includes(foe.kind)) state.beaten.push(foe.kind);
  }
  gainSkill(state, "command", xp, events);
  op.wave++;
  op.foes = [];
  op.waitMs = REST_MS;
  events.push({ kind: "group-beaten", botnet: index, node: op.node });
  const waves = wavesOf(state, op);
  if (waves === null || op.wave < waves.length) return;
  if (op.kind === "garrison" && cellAt(state, op.node) === undefined) {
    state.cells.push({ node: op.node, spec: null, addons: [], stored: 0 });
    events.push({ kind: "node-claimed", node: op.node });
    endConquered(state, events);
  }
  if (op.kind === "raid" && state.raid?.node === op.node) {
    state.raid = null;
    events.push({ kind: "raid-repelled", node: op.node, alone: false });
  }
  const vault = op.kind === "vault" ? vaultAt(state.seed, op.node) : undefined;
  if (vault !== undefined && !state.vaults.includes(vault)) {
    state.vaults.push(vault);
    // a reward is kept whatever the lockers hold
    for (const { item, amount } of VAULTS[vault].reward) give(state, item, amount);
    events.push({ kind: "vault-cleared", vault });
  }
  comeHome(state, op);
}

/** A bot under the threshold takes a patch, if one is there and its last is long enough ago. */
function patch(state: GameState, bot: Bot, stats: BotStats): void {
  if (bot.patchMs > 0 || bot.uptime >= stats.uptime * state.patchAt) return;
  if ((state.items.patch ?? 0) < 1) return;
  give(state, "patch", -1);
  bot.uptime = Math.min(bot.uptime + stats.uptime * patchShare(state), stats.uptime);
  bot.patchMs = PATCH_EVERY_MS;
}

/** One tick of a fight: every bot online fires what is due at the first hostile up, then every hostile at the first bot. */
function fight(state: GameState, botnet: Botnet, index: number, op: Op, events: GameEvent[]): void {
  for (const bot of botnet.bots) {
    if (bot.uptime <= 0) continue;
    for (const payload of bot.payloads) {
      payload.cooldownMs -= TICK_MS;
      if (payload.cooldownMs > 0) continue;
      const foe = op.foes.find((f) => f.uptime > 0);
      if (foe === undefined) break;
      const attack = PAYLOADS[payload.id];
      payload.cooldownMs += attack.everyMs;
      const level = skillLevel(state, attack.type);
      const scale = 1 + DAMAGE_PER_LEVEL * (level - 1) + damageBonus(state, attack.type);
      const dealt = strike(state, attack, scale, foe, HOSTILES[foe.kind]);
      if (dealt > 0) gainSkill(state, attack.type, dealt * XP_PER_DAMAGE, events);
    }
  }
  const shielded = capstone(state, "bureau") ? 0.75 : 1;
  const scale =
    Math.max(1 - DEFENSE_PER_LEVEL * (skillLevel(state, "defense") - 1), 0.5) * shielded;
  for (const foe of op.foes) {
    if (foe.uptime <= 0) continue;
    const hostile = HOSTILES[foe.kind];
    foe.firewall = Math.min(foe.firewall + hostile.firewall * HOSTILE_REGEN, hostile.firewall);
    foe.cooldownMs -= TICK_MS;
    if (foe.cooldownMs > 0) continue;
    const at = botnet.bots.findIndex((b) => b.uptime > 0);
    const bot = botnet.bots[at];
    if (bot === undefined) break;
    foe.cooldownMs += hostile.attack.everyMs;
    const taken = strike(state, hostile.attack, scale, bot, botStats(bot));
    if (taken > 0) gainSkill(state, "defense", taken * XP_PER_DAMAGE, events);
    if (bot.uptime <= 0) events.push({ kind: "bot-offline", botnet: index, bot: at });
  }
  if (op.foes.every((foe) => foe.uptime <= 0)) won(state, index, op, events);
  else if (botnet.bots.every((bot) => bot.uptime <= 0)) {
    events.push({ kind: "op-lost", botnet: index, node: op.node });
    comeHome(state, op);
  }
}

/** Every botnet's tick: at home its bots are rebuilt, out it travels or fights. */
export function advanceBotnets(state: GameState, events: GameEvent[]): void {
  const speed = rebuildSpeed(state);
  const regen = perTick(firewallRegen(state));
  state.botnets.forEach((botnet, index) => {
    const { op } = botnet;
    for (const bot of botnet.bots) {
      const stats = botStats(bot);
      if (op === null) {
        const step = (stats.uptime * TICK_MS * speed) / REBUILD_MS;
        bot.uptime = Math.min(bot.uptime + step, stats.uptime);
        bot.firewall = stats.firewall;
        bot.patchMs = 0;
      } else if (bot.uptime > 0) {
        bot.firewall = Math.min(bot.firewall + stats.firewall * regen, stats.firewall);
        bot.patchMs = Math.max(bot.patchMs - TICK_MS, 0);
        // on the way home it is rebuilt for nothing
        if (op.phase === "fight") patch(state, bot, stats);
      }
    }
    if (op === null) return;
    if (op.phase === "fight" && op.foes.length > 0) {
      fight(state, botnet, index, op, events);
      return;
    }
    op.waitMs -= TICK_MS;
    if (op.waitMs > 0) return;
    if (op.phase === "back") {
      botnet.op = null;
      events.push({ kind: "botnet-home", botnet: index });
      return;
    }
    op.phase = "fight";
    op.waitMs = 0;
    op.foes = spawn(state, op);
    // a raid repelled by another botnet leaves nothing to fight
    if (op.foes.length === 0) comeHome(state, op);
  });
}

/** Botnets follow the Uplink: a new one starts empty and at home. */
export function fitBotnets(state: GameState): void {
  while (state.botnets.length < botnetCount(state)) state.botnets.push({ bots: [], op: null });
}
