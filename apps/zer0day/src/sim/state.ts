// The game state: everything a save holds.

import type { ActionId } from "../content/actions.ts";
import type { CellAddonId, SpecId } from "../content/cells.ts";
import { type CrewId, STARTING_CREW } from "../content/crew.ts";
import type { CropId } from "../content/crops.ts";
import type { DepartmentId } from "../content/departments.ts";
import type { ItemId } from "../content/items.ts";
import {
  type DefenseId,
  type HostileId,
  PATCH_DEFAULT,
  type PayloadId,
  type RigId,
  type SkillId,
  type VaultId,
} from "../content/ops.ts";
import { type RoomId, STARTING_ROOMS } from "../content/rooms.ts";
import type { UnlockId } from "../content/unlocks.ts";
import { HOME, type NodeId } from "./map.ts";

export type Job = {
  action: ActionId;
  progressMs: number;
  /** `new` has not tried to start; `working` has taken its inputs; `waiting` lacks them and retries by itself. */
  phase: "new" | "working" | "waiting";
};

/** A planted Grow room bed. An empty bed is null. */
export type Bed = { crop: CropId; progressMs: number };

/** What stands in a node of yours other than home. It works with nobody assigned. */
export type Cell = {
  node: NodeId;
  /** Null until it is first set up. */
  spec: SpecId | null;
  addons: CellAddonId[];
  /** How far along the next trickle is, 0 to under 1. */
  stored: number;
};

/** A rig of yours out on the net, and what it is fitted with. */
export type Bot = {
  rig: RigId;
  /** Each fitted payload, and the time until it fires again. */
  payloads: { id: PayloadId; cooldownMs: number }[];
  defenses: DefenseId[];
  uptime: number;
  firewall: number;
  /** Ms until it can take another patch. */
  patchMs: number;
};

/** One hostile of the group being fought. */
export type Foe = { kind: HostileId; uptime: number; firewall: number; cooldownMs: number };

export type OpKind = "sweep" | "garrison" | "vault";

/** What a botnet is out doing. */
export type Op = {
  kind: OpKind;
  node: NodeId;
  /** `out` on the way there, `fight` on the node, `back` on the way home. */
  phase: "out" | "fight" | "back";
  /** The links between home and the node. */
  hops: number;
  /** Ms until it arrives, the next group shows, or it is home. */
  waitMs: number;
  /** Groups beaten so far. */
  wave: number;
  /** The group being fought, in the order it is hit; empty between groups. */
  foes: Foe[];
};

/** Bots in formation order: the first online one is hit first. */
export type Botnet = { bots: Bot[]; op: Op | null };

export type GameState = {
  seed: number;
  /** The seeded generator's state: every roll in the game comes from here. */
  rng: number;
  ticks: number;
  /** A missing key is zero. */
  items: Partial<Record<ItemId, number>>;
  /** Department XP. A missing key is zero. */
  xp: Partial<Record<DepartmentId, number>>;
  /** Mastery XP per item. A missing key is zero. */
  mastery: Partial<Record<ActionId, number>>;
  /** Mastery pool XP per department. A missing key is zero. */
  pool: Partial<Record<DepartmentId, number>>;
  /** Room levels. A missing key is not built. */
  rooms: Partial<Record<RoomId, number>>;
  /** What has been made or researched for good, in the order it was. */
  unlocks: UnlockId[];
  /** The roster, in the order they joined. */
  crew: CrewId[];
  jobs: Partial<Record<CrewId, Job>>;
  /** Progress of once-made projects that are paid for and have nobody on them. */
  projects: Partial<Record<ActionId, number>>;
  /** Grow room beds: two per Grow room level. */
  beds: (Bed | null)[];
  /** Ticks of work each crew member is still fed for. A missing key is zero. */
  fed: Partial<Record<CrewId, number>>;
  /** Nodes on the map so far, home first. The map itself comes from the seed. */
  revealed: NodeId[];
  /** One per node of yours other than home, in the order they were taken. */
  cells: Cell[];
  /** How far each sale's price has fallen from selling it repeatedly, 0 to 0.3. A missing key is zero. */
  glut: Partial<Record<ActionId, number>>;
  /** One per botnet the Uplink gives. */
  botnets: Botnet[];
  /** Ops XP per skill. A missing key is zero. */
  ops: Partial<Record<SkillId, number>>;
  /** The vaults cleared, in the order they were. */
  vaults: VaultId[];
  /** A bot under this share of its uptime takes a patch. */
  patchAt: number;
};

// primitives first: a branded number is also an object type, and must stay a number
type DeepReadonly<T> = T extends string | number | boolean | null | undefined
  ? T
  : { readonly [K in keyof T]: DeepReadonly<T[K]> };

/** What the interface and the scene read; only `tick` and `apply` change a game. */
export type Snapshot = DeepReadonly<GameState>;

export function newGame(seed: number): GameState {
  return {
    seed,
    rng: seed | 0,
    ticks: 0,
    items: {},
    xp: {},
    mastery: {},
    pool: {},
    rooms: { ...STARTING_ROOMS },
    unlocks: [],
    crew: [STARTING_CREW],
    jobs: {},
    projects: {},
    beds: [],
    fed: {},
    revealed: [HOME],
    cells: [],
    glut: {},
    botnets: [],
    ops: {},
    vaults: [],
    patchAt: PATCH_DEFAULT,
  };
}
