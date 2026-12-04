// The save file: its format, version, size limit and the migrations from older versions.

import * as v from "valibot";
import { ACTION_IDS } from "../content/actions.ts";
import { CELL_ADDON_IDS, SPEC_IDS } from "../content/cells.ts";
import { CREW_IDS } from "../content/crew.ts";
import { CROP_IDS } from "../content/crops.ts";
import { DEPARTMENT_IDS } from "../content/departments.ts";
import { FACTION_IDS } from "../content/factions.ts";
import { ITEM_IDS } from "../content/items.ts";
import {
  DEFENSE_IDS,
  HOSTILE_IDS,
  PATCH_DEFAULT,
  PATCH_LEVELS,
  PAYLOAD_IDS,
  RIG_IDS,
  SKILL_IDS,
  VAULT_IDS,
} from "../content/ops.ts";
import { ROOM_IDS } from "../content/rooms.ts";
import { STORY_IDS } from "../content/stories.ts";
import { UNLOCK_IDS } from "../content/unlocks.ts";
import { HOME, mapOf, type NodeId } from "../sim/map.ts";
import { freshFactions, type GameState } from "../sim/state.ts";
import { TICK_MS } from "../sim/tick.ts";

/** The save format's version. A change to GameState bumps it and adds a step to MIGRATIONS. */
export const SAVE_VERSION = 4;

/** Saves larger than this are refused, here and by the sync service. */
export const MAX_SAVE_BYTES = 64 * 1024;

const PREFIX = "zer0day:";

const amount = v.pipe(v.number(), v.finite(), v.minValue(0));
const whole = v.pipe(v.number(), v.integer(), v.minValue(0));
const node = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(0),
  // every map has the same number of nodes, so any seed's will do
  v.maxValue(mapOf(0).nodes.length - 1),
  v.transform((n) => n as NodeId),
);

const handover = v.object({
  kind: v.picklist(["delivery", "scan", "build", "charter"]),
  faction: v.picklist(FACTION_IDS),
  item: v.picklist(ITEM_IDS),
  amount: whole,
  coin: whole,
});

const bounty = v.object({
  kind: v.literal("bounty"),
  faction: v.picklist(FACTION_IDS),
  hostile: v.picklist(HOSTILE_IDS),
  node,
  amount: whole,
  coin: whole,
});

const State = v.pipe(
  v.object({
    seed: v.pipe(whole, v.maxValue(0xffffffff)),
    rng: v.pipe(v.number(), v.integer()),
    ticks: whole,
    items: v.record(v.picklist(ITEM_IDS), amount),
    xp: v.record(v.picklist(DEPARTMENT_IDS), amount),
    mastery: v.record(v.picklist(ACTION_IDS), amount),
    pool: v.record(v.picklist(DEPARTMENT_IDS), amount),
    rooms: v.record(v.picklist(ROOM_IDS), v.pipe(whole, v.maxValue(5))),
    unlocks: v.array(v.picklist(UNLOCK_IDS)),
    crew: v.pipe(v.array(v.picklist(CREW_IDS)), v.minLength(1)),
    jobs: v.record(
      v.picklist(CREW_IDS),
      v.object({
        action: v.picklist(ACTION_IDS),
        progressMs: amount,
        phase: v.picklist(["new", "working", "waiting"]),
      }),
    ),
    projects: v.record(v.picklist(ACTION_IDS), amount),
    beds: v.array(v.nullable(v.object({ crop: v.picklist(CROP_IDS), progressMs: amount }))),
    fed: v.record(v.picklist(CREW_IDS), whole),
    revealed: v.array(node),
    cells: v.array(
      v.object({
        node,
        spec: v.nullable(v.picklist(SPEC_IDS)),
        addons: v.array(v.picklist(CELL_ADDON_IDS)),
        stored: amount,
      }),
    ),
    glut: v.record(v.picklist(ACTION_IDS), amount),
    botnets: v.pipe(
      v.array(
        v.object({
          bots: v.pipe(
            v.array(
              v.object({
                rig: v.picklist(RIG_IDS),
                payloads: v.array(
                  v.object({
                    id: v.picklist(PAYLOAD_IDS),
                    cooldownMs: v.pipe(v.number(), v.finite()),
                  }),
                ),
                defenses: v.array(v.picklist(DEFENSE_IDS)),
                uptime: amount,
                firewall: amount,
                patchMs: amount,
              }),
            ),
            v.maxLength(6),
          ),
          op: v.nullable(
            v.object({
              kind: v.picklist(["sweep", "garrison", "vault", "raid"]),
              node,
              phase: v.picklist(["out", "fight", "back"]),
              hops: whole,
              waitMs: v.pipe(v.number(), v.finite()),
              wave: whole,
              foes: v.array(
                v.object({
                  kind: v.picklist(HOSTILE_IDS),
                  uptime: amount,
                  firewall: amount,
                  cooldownMs: v.pipe(v.number(), v.finite()),
                }),
              ),
            }),
          ),
        }),
      ),
      v.maxLength(3),
    ),
    ops: v.record(v.picklist(SKILL_IDS), amount),
    vaults: v.array(v.picklist(VAULT_IDS)),
    patchAt: v.picklist(PATCH_LEVELS),
    standing: v.record(
      v.picklist(FACTION_IDS),
      v.pipe(v.number(), v.minValue(-100), v.maxValue(100)),
    ),
    wars: v.array(v.picklist(FACTION_IDS)),
    contracts: v.pipe(v.array(v.union([handover, bounty])), v.maxLength(20)),
    bounty: v.nullable(v.object({ ...bounty.entries, beaten: whole })),
    day: whole,
    gifts: v.record(v.picklist(FACTION_IDS), whole),
    charters: v.record(v.picklist(FACTION_IDS), whole),
    inbox: v.pipe(v.array(v.picklist(STORY_IDS)), v.maxLength(5)),
    seen: v.array(v.picklist(STORY_IDS)),
    storyMs: v.pipe(v.number(), v.finite()),
    raid: v.nullable(v.object({ node, tier: v.pipe(whole, v.minValue(1), v.maxValue(6)) })),
    raidMs: v.pipe(v.number(), v.finite()),
    found: v.array(v.picklist(ITEM_IDS)),
    beaten: v.array(v.picklist(HOSTILE_IDS)),
  }),
  v.check(
    (state) => Object.keys(state.jobs).every((crew) => state.crew.some((c) => c === crew)),
    "a job belongs to someone not on the roster",
  ),
  v.check(
    (state) => state.cells.every(({ node }) => state.revealed.includes(node)),
    "a cell is in a node not on the map",
  ),
  v.check(
    (state) =>
      new Set([HOME, ...state.cells.map(({ node }) => node)]).size === state.cells.length + 1,
    "two cells share a node, or one is at home",
  ),
  v.check(
    (state) => state.botnets.every(({ op }) => op === null || state.revealed.includes(op.node)),
    "a botnet is out at a node not on the map",
  ),
  v.check(
    (state) => state.raid === null || state.cells.some(({ node }) => node === state.raid?.node),
    "a raid is on a node that is not a cell of yours",
  ),
);

const Document = v.object({
  game: v.literal("zer0day"),
  version: v.literal(SAVE_VERSION),
  /** When it was saved, in ms since 1970: the game catches up from here. */
  savedAt: whole,
  state: State,
});

export type SaveDocument = {
  game: "zer0day";
  version: number;
  savedAt: number;
  state: GameState;
};

/** One step per version: MIGRATIONS[n] turns a version n document into version n + 1. */
const MIGRATIONS: Readonly<
  Record<number, (doc: Record<string, unknown>) => Record<string, unknown>>
> = {
  // botnets (step 5): none yet, no ops XP, no vault cleared
  1: (doc) => ({
    ...doc,
    state: {
      ...(typeof doc["state"] === "object" ? doc["state"] : {}),
      botnets: [],
      ops: {},
      vaults: [],
      patchAt: PATCH_DEFAULT,
    },
  }),
  // factions, events and raids (step 6): none met, nothing in the inbox
  2: (doc) => ({
    ...doc,
    state: { ...(typeof doc["state"] === "object" ? doc["state"] : {}), ...freshFactions() },
  }),
  // the completion log (step 7): what the lockers hold now counts as found, no hostile yet as beaten
  3: (doc) => {
    const state = typeof doc["state"] === "object" && doc["state"] !== null ? doc["state"] : {};
    const items =
      "items" in state && typeof state.items === "object" && state.items !== null
        ? state.items
        : {};
    const found = Object.entries(items).flatMap(([item, n]) =>
      typeof n === "number" && n > 0 ? [item] : [],
    );
    return { ...doc, state: { ...state, found, beaten: [] } };
  },
};

export function toDocument(state: GameState, savedAt: number): SaveDocument {
  return { game: "zer0day", version: SAVE_VERSION, savedAt, state };
}

/** How long a save has been played, from its ticks. */
export const playedMs = (doc: SaveDocument) => doc.state.ticks * TICK_MS;

export type Parsed = { ok: true; doc: SaveDocument } | { ok: false; reason: string };

/** Reads a document from anywhere outside the game: storage, an import, the sync service. */
export function parseDocument(input: unknown): Parsed {
  let doc = input;
  if (typeof doc === "object" && doc !== null && "version" in doc) {
    for (
      let version = doc.version;
      typeof version === "number" && version < SAVE_VERSION;
      version++
    ) {
      const step = MIGRATIONS[version];
      if (step === undefined) return { ok: false, reason: `no way to read version ${version}` };
      doc = { ...step(doc as Record<string, unknown>), version: version + 1 };
    }
  }
  const parsed = v.safeParse(Document, doc);
  if (!parsed.success) {
    const first = parsed.issues[0];
    const where = (first === undefined ? null : v.getDotPath(first)) ?? "";
    if (first?.received === "undefined" && where !== "")
      return { ok: false, reason: `${where} is missing` };
    return {
      ok: false,
      reason: `${where === "" ? "" : `${where}: `}${first?.message ?? "unreadable"}`,
    };
  }
  const { state, ...rest } = parsed.output;
  return { ok: true, doc: { ...rest, state } };
}

/** A save as one line of text, to copy elsewhere. */
export function exportString(doc: SaveDocument): string {
  return `${PREFIX}${btoa(JSON.stringify(doc))}`;
}

/** Reads a save that was exported as text. */
export function importString(text: string): Parsed {
  const trimmed = text.trim();
  if (trimmed.length > MAX_SAVE_BYTES * 2) return { ok: false, reason: "too long to be a save" };
  if (!trimmed.startsWith(PREFIX)) return { ok: false, reason: "not a zer0day save" };
  let json: unknown;
  try {
    json = JSON.parse(atob(trimmed.slice(PREFIX.length)));
  } catch {
    return { ok: false, reason: "the text is damaged" };
  }
  return parseDocument(json);
}
