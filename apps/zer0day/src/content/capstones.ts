// Each department's capstone: made once at level 90 from tier 6 materials, with one strong effect.

import { type Action, MINUTE, of } from "./action.ts";
import type { DepartmentId } from "./departments.ts";
import type { Stack } from "./items.ts";
import { UNLOCKS, type UnlockId } from "./unlocks.ts";

/** The department level at which every capstone is listed. */
export const CAPSTONE_LEVEL = 90;

const capstone = (department: DepartmentId, unlock: UnlockId, inputs: Stack[]): Action => ({
  name: UNLOCKS[unlock].name,
  department,
  level: CAPSTONE_LEVEL,
  durationMs: 240 * MINUTE,
  inputs,
  // half an XP per second, as every project
  xp: 240 * 30,
  result: { kind: "unlock", unlock },
});

export const CAPSTONES = {
  "hand-truck": capstone("scavenging", "hand-truck", of([1500, "bot-shells"])),
  "master-key": capstone("breakins", "master-key", of([500, "bot-alloy"], [500, "wiped-cores"])),
  "sim-splitter": capstone("lifting", "sim-splitter", of([1000, "handsets"], [50, "core-arrays"])),
  "co2-tank": capstone("hydroponics", "co2-tank", of([1000, "meal"], [50, "core-arrays"])),
  "solvent-still": capstone(
    "cleaning",
    "solvent-still",
    of([500, "bot-alloy"], [500, "wiped-cores"]),
  ),
  "pick-and-place": capstone("hardware", "pick-and-place", of([100, "core-arrays"])),
  "scissor-lift": capstone("buildout", "scissor-lift", of([2, "mainframe"], [50, "core-arrays"])),
  "dish-array": capstone("recon", "dish-array", of([5000, "data"], [50, "core-arrays"])),
  "shared-lib": capstone("dev", "shared-lib", of([10_000, "data"], [50, "core-arrays"])),
  "buyer-list": capstone("fencing", "buyer-list", of([100_000, "coin"], [50, "core-arrays"])),
} as const satisfies Partial<Record<UnlockId, Action>>;
