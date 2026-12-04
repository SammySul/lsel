// Draws a botnet: its bots at home, a packet along the route on the way, and in a fight both lines trading packets.

import { HOSTILES, REBUILD_MS, RIGS, VAULTS } from "../../content/ops.ts";
import { botStats, rebuilt, route, vaultAt, wavesOf } from "../../sim/botnets.ts";
import { HOME, mapOf, nodeOf } from "../../sim/map.ts";
import { hopMs, ownerOf, rebuildSpeed } from "../../sim/rules.ts";
import type { Snapshot } from "../../sim/state.ts";
import { common, span, stacks } from "../ui/format.ts";
import { OWNER_MARKS } from "./netmap.ts";
import type { Screen, Tone } from "./screen.ts";

export type OpsFrame = {
  readonly state: Snapshot;
  /** Which botnet is shown. */
  readonly botnet: number;
  readonly timeMs: number;
  /** Reduced motion: no packets, and the route's packet stays where the op is. */
  readonly still: boolean;
};

const NAME = 9;
const BAR = 6;
const SHIELD = 4;
// a side with both bars, and the narrowest lane between two sides
const WIDE = NAME + SHIELD + 2 + 1 + BAR + 2;
const LANE = 7;
const STEP_MS = 125;

const fill = (share: number, width: number, full: string) => {
  const filled = Math.max(Math.min(Math.round(share * width), width), share > 0 ? 1 : 0);
  return `${full.repeat(filled)}${".".repeat(width - filled)}`;
};

/** Where a botnet is and what it is doing, in a few words: the panel and the scene say the same. */
export function opStatus(state: Snapshot, index: number): string {
  const botnet = state.botnets[index];
  if (botnet === undefined) return "";
  const { op, bots } = botnet;
  if (op === null) {
    if (bots.length === 0) return "home, no bots yet";
    if (rebuilt(botnet)) return "home, ready";
    const left = Math.max(...bots.map((bot) => 1 - bot.uptime / botStats(bot).uptime));
    const ms = (left * REBUILD_MS) / rebuildSpeed(state);
    return `home, rebuilding ${span(Math.ceil(ms / 1000) * 1000)}`;
  }
  const { name } = nodeOf(mapOf(state.seed), op.node);
  const left = span(Math.ceil(op.waitMs / 1000) * 1000);
  if (op.phase === "out") return `out to ${name}, ${left}`;
  if (op.phase === "back") return `back from ${name}, ${left}`;
  const waves = wavesOf(state, op);
  const vault = vaultAt(state.seed, op.node);
  const where =
    op.kind === "sweep"
      ? `sweeping ${name}`
      : op.kind === "vault" && vault !== undefined
        ? `in ${VAULTS[vault].name}`
        : `at ${name}'s garrison`;
  return waves === null
    ? `${where}, group ${op.wave + 1}`
    : `${where}, wave ${Math.min(op.wave + 1, waves.length)} of ${waves.length}`;
}

/** The botnet in words, for anyone who cannot see the scene; uptime in steps of 10%, so a still frame is redrawn at each. */
export function describeOps(state: Snapshot, index: number): string {
  const botnet = state.botnets[index];
  if (botnet === undefined) return "No botnet yet.";
  const lines = [`Botnet ${index + 1}: ${opStatus(state, index)}.`];
  botnet.bots.forEach((bot, i) => {
    const share = Math.ceil((bot.uptime / botStats(bot).uptime) * 10) * 10;
    lines.push(
      `Bot ${i + 1}, a ${RIGS[bot.rig].name.toLowerCase()}: ${share === 0 ? "offline" : `${share}% uptime`}.`,
    );
  });
  const foes = (botnet.op?.foes ?? []).filter((foe) => foe.uptime > 0);
  if (foes.length > 0) {
    lines.push(`Against ${foes.map((foe) => common(HOSTILES[foe.kind].name)).join(", ")}.`);
  }
  return lines.join(" ");
}

/** Draws one botnet on a screen. */
export function drawOps(screen: Screen, { state, botnet: index, timeMs, still }: OpsFrame): void {
  const botnet = state.botnets[index];
  if (botnet === undefined || screen.cols < 2 * (NAME + BAR + 2) + LANE || screen.rows < 5) return;
  const { op, bots } = botnet;
  const map = mapOf(state.seed);
  const step = still ? 0 : Math.floor(timeMs / STEP_MS);
  const wide = screen.cols >= 2 * WIDE + LANE;
  const side = wide ? WIDE : NAME + BAR + 2;

  screen.put(0, 0, `$ botnet ${index + 1} --status`, "dim");
  screen.put(0, 1, opStatus(state, index).slice(0, screen.cols), "text");
  let top = 3;

  if (op !== null && op.phase !== "fight") {
    // the route, home to the node, and the botnet as a packet on it
    const path = [HOME, ...(route(state, op.node) ?? [op.node])];
    const gap = Math.max(Math.min(Math.floor((screen.cols - NAME) / op.hops), 16), 4);
    const total = op.hops * hopMs(state);
    const gone = op.phase === "out" ? 1 - op.waitMs / total : op.waitMs / total;
    screen.put(0, top, "─".repeat(op.hops * gap), "dim");
    path.forEach((node, hop) => {
      const { mark, tone } = OWNER_MARKS[ownerOf(state, node)];
      screen.put(hop * gap, top, mark, tone);
      if (gap >= NAME + 2) screen.put(hop * gap, top + 1, nodeOf(map, node).name, "sub");
    });
    const at = Math.min(Math.max(Math.round(gone * op.hops * gap), 1), op.hops * gap - 1);
    screen.put(at, top, op.phase === "out" ? ">" : "<", "accent");
    top += 3;
  }

  const fighting = op?.phase === "fight" && op.foes.some((foe) => foe.uptime > 0);
  const lane = screen.cols - 2 * side - 2;
  bots.forEach((bot, i) => {
    const y = top + i;
    if (y >= screen.rows) return;
    const stats = botStats(bot);
    const online = bot.uptime > 0;
    const tone: Tone = online ? "accent" : "dim";
    screen.put(0, y, RIGS[bot.rig].name.toLowerCase().slice(0, NAME - 1), tone);
    let x = NAME;
    if (wide) {
      screen.put(
        x,
        y,
        `(${fill(bot.firewall / stats.firewall, SHIELD, "=")})`,
        online ? "sub" : "dim",
      );
      x += SHIELD + 3;
    }
    screen.put(x, y, `[${fill(bot.uptime / stats.uptime, BAR, "#")}]`, online ? "sub" : "dim");
    if (fighting && online && !still && bot.payloads.length > 0) {
      screen.put(side + 1 + ((step + i * 3) % lane), y, ">", "accent");
    }
  });
  (op?.foes ?? []).forEach((foe, i) => {
    const y = top + i;
    if (y >= screen.rows) return;
    const hostile = HOSTILES[foe.kind];
    const up = foe.uptime > 0;
    const { tone } = OWNER_MARKS[hostile.tier >= 5 ? "bots" : "gangs"];
    let x = screen.cols - side;
    screen.put(x, y, `[${fill(foe.uptime / hostile.uptime, BAR, "#")}]`, up ? "sub" : "dim");
    x += BAR + 3;
    if (wide) {
      // a hostile with no firewall has no bar for one
      if (hostile.firewall > 0) {
        const bar = fill(foe.firewall / hostile.firewall, SHIELD, "=");
        screen.put(x, y, `(${bar})`, up ? "sub" : "dim");
      }
      x += SHIELD + 3;
    }
    const name = hostile.name.replace(/^The /, "").toLowerCase();
    screen.put(x, y, name.slice(0, NAME), up ? tone : "dim");
    if (fighting && up && !still) {
      screen.put(screen.cols - side - 2 - ((step + i * 5) % lane), y, "<", tone);
    }
  });

  const held = stacks([
    { item: "patch", amount: state.items.patch ?? 0 },
    { item: "burner", amount: state.items.burner ?? 0 },
  ]);
  const foot = `patch under ${Math.round(state.patchAt * 100)}%  ${held}`;
  const last = top + Math.max(bots.length, op?.foes.length ?? 0) + 1;
  if (last < screen.rows) screen.put(0, last, foot.slice(0, screen.cols), "dim");
}
