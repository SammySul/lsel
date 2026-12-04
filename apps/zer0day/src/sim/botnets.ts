// What is read off a game's botnets: a bot's stats, routes, what a node offers, and what keeps a botnet home.

import { FORCE_GARRISONS, FORCE_RAIDS } from "../content/forces.ts";
import {
  BOT_LEVELS,
  DEFENSES,
  type DefenseType,
  GARRISONS,
  type HostileId,
  RAIDS,
  RIGS,
  type SkillId,
  SWEEPS,
  VAULT_IDS,
  VAULTS,
  type VaultId,
} from "../content/ops.ts";
import { LEVELS } from "./levels.ts";
import { HOME, mapOf, type NodeId, nodeOf } from "./map.ts";
import { raidFrom } from "./raids.ts";
import { isFaction, ownerOf, protectorate, roomLevel } from "./rules.ts";
import type { OpKind, Snapshot } from "./state.ts";

type Bot = Snapshot["botnets"][number]["bots"][number];
type Botnet = Snapshot["botnets"][number];
type Op = NonNullable<Botnet["op"]>;

/** A bot never dodges more than this share of attacks. */
const STEALTH_MAX = 0.75;

export const skillLevel = (state: Snapshot, skill: SkillId) =>
  LEVELS.levelOf(state.ops[skill] ?? 0);

/** Bots a botnet takes: one, and one more at each of Command's steps. */
export const botSlots = (state: Snapshot) =>
  1 + BOT_LEVELS.filter((level) => skillLevel(state, "command") >= level).length;

/** Botnets the Uplink runs: one, a second at level III and a third at V. */
export function botnetCount(state: Snapshot): number {
  const level = roomLevel(state, "uplink");
  return level >= 5 ? 3 : level >= 3 ? 2 : Math.min(level, 1);
}

export type BotStats = {
  readonly uptime: number;
  readonly firewall: number;
  readonly hardening: number;
  readonly stealth: number;
  /** The defense it leans on: its first fitted one's. */
  readonly lean: DefenseType | null;
};

/** A bot's rig with what its defenses add. */
export function botStats(bot: Bot): BotStats {
  const rig = RIGS[bot.rig];
  let { firewall, hardening, stealth } = rig;
  for (const id of bot.defenses) {
    firewall += DEFENSES[id].firewall;
    hardening += DEFENSES[id].hardening;
    stealth += DEFENSES[id].stealth;
  }
  const [first] = bot.defenses;
  return {
    uptime: rig.uptime,
    firewall,
    hardening,
    stealth: Math.min(stealth, STEALTH_MAX),
    lean: first === undefined ? null : DEFENSES[first].type,
  };
}

/** Whether every bot is whole again. */
export const rebuilt = (botnet: Botnet) =>
  botnet.bots.every((bot) => bot.uptime >= botStats(bot).uptime);

/** The nodes from home to `node` over traced links, home left out; null when no traced way leads there. */
export function route(state: Snapshot, node: NodeId): NodeId[] | null {
  if (!state.revealed.includes(node)) return null;
  const map = mapOf(state.seed);
  const from = new Map<NodeId, NodeId>();
  const queue: NodeId[] = [HOME];
  for (const at of queue) {
    if (at === node) break;
    for (const link of nodeOf(map, at).links) {
      if (link === HOME || from.has(link) || !state.revealed.includes(link)) continue;
      from.set(link, at);
      queue.push(link);
    }
  }
  const path: NodeId[] = [];
  for (let at: NodeId | undefined = node; at !== undefined && at !== HOME; at = from.get(at)) {
    path.unshift(at);
  }
  return node === HOME || from.has(node) ? path : null;
}

/** The node each vault is on: Root's is the Root node, the map's last; a tier's others take its nodes in the order of the nodes' own seeds. */
function vaultNodes(seed: number): Map<NodeId, VaultId> {
  const { nodes } = mapOf(seed);
  const root = nodes.at(-1);
  const placed = new Map<NodeId, VaultId>();
  const taken = new Map<number, number>();
  for (const vault of VAULT_IDS) {
    const { tier } = VAULTS[vault];
    if (VAULTS[vault].root && root !== undefined) {
      placed.set(root.id, vault);
      continue;
    }
    const among = nodes
      .filter((node) => node.tier === tier && node.id !== HOME && node !== root)
      .sort((a, b) => a.seed - b.seed || a.id - b.id);
    const index = taken.get(tier) ?? 0;
    taken.set(tier, index + 1);
    const node = among[index];
    if (node !== undefined) placed.set(node.id, vault);
  }
  return placed;
}

let placedFor: { seed: number; vaults: Map<NodeId, VaultId> } | undefined;

/** The vault on a node, if there is one. It is never stored: the seed places it. */
export function vaultAt(seed: number, node: NodeId): VaultId | undefined {
  if (placedFor?.seed !== seed) placedFor = { seed, vaults: vaultNodes(seed) };
  return placedFor.vaults.get(node);
}

/** What a botnet can do on a node: sweep what no faction holds, take a node that isn't yours (a faction's means war), run a vault, repel a raid. */
export function opsAt(state: Snapshot, node: NodeId): OpKind[] {
  if (node === HOME || !state.revealed.includes(node)) return [];
  const { tier } = nodeOf(mapOf(state.seed), node);
  const owner = ownerOf(state, node);
  const kinds: OpKind[] = [];
  if (state.raid?.node === node) kinds.push("raid");
  if (!isFaction(owner) && SWEEPS[tier] !== undefined) kinds.push("sweep");
  // a faction's own forces hold its nodes, whatever its tier's gangs
  const held = isFaction(owner)
    ? !protectorate(state, owner)
    : owner !== "you" && owner !== "none" && GARRISONS[tier] !== undefined;
  if (held) kinds.push("garrison");
  if (vaultAt(state.seed, node) !== undefined) kinds.push("vault");
  return kinds;
}

/** The fixed waves of an op, or null for a sweep, which has no end. A raid's are the raid on now's, or none; a faction's node and its raids are its own forces'. */
export function wavesOf(
  state: Snapshot,
  op: Pick<Op, "kind" | "node">,
): readonly (readonly HostileId[])[] | null {
  const { seed } = state;
  if (op.kind === "sweep") return null;
  if (op.kind === "raid") {
    if (state.raid?.node !== op.node) return [];
    const from = raidFrom(state, op.node)?.holder;
    return from !== undefined && isFaction(from)
      ? FORCE_RAIDS[from]
      : (RAIDS[state.raid.tier] ?? []);
  }
  if (op.kind === "garrison") {
    const { tier, holder } = nodeOf(mapOf(seed), op.node);
    return isFaction(holder) ? FORCE_GARRISONS[holder] : (GARRISONS[tier] ?? []);
  }
  const vault = vaultAt(seed, op.node);
  return vault === undefined ? [] : VAULTS[vault].waves;
}

/** Every kind of hostile an op on a node can meet, each once, in the order met. */
export function hostilesAt(state: Snapshot, kind: OpKind, node: NodeId): HostileId[] {
  const groups =
    wavesOf(state, { kind, node }) ?? SWEEPS[nodeOf(mapOf(state.seed), node).tier] ?? [];
  return [...new Set(groups.flat())];
}

export type LaunchBlock =
  | { readonly kind: "no-target" }
  | { readonly kind: "out" }
  | { readonly kind: "no-bots" }
  | { readonly kind: "no-payload" }
  | { readonly kind: "rebuilding" }
  | { readonly kind: "burners"; readonly needs: number };

/** Why a botnet cannot go out on an op now, or null when it can. */
export function launchBlock(
  state: Snapshot,
  index: number,
  kind: OpKind,
  node: NodeId,
): LaunchBlock | null {
  const botnet = state.botnets[index];
  const path = route(state, node);
  if (botnet === undefined || path === null || !opsAt(state, node).includes(kind)) {
    return { kind: "no-target" };
  }
  if (botnet.op !== null) return { kind: "out" };
  if (botnet.bots.length === 0) return { kind: "no-bots" };
  if (botnet.bots.every((bot) => bot.payloads.length === 0)) return { kind: "no-payload" };
  if (!rebuilt(botnet)) return { kind: "rebuilding" };
  if ((state.items.burner ?? 0) < path.length) return { kind: "burners", needs: path.length };
  return null;
}
