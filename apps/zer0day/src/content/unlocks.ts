// Unlocks: tools built or written once and kept, and what each changes.

import type { DepartmentId } from "./departments.ts";
import { idsOf } from "./table.ts";

/** What owning an unlock changes. */
export type Effect =
  | { readonly kind: "open"; readonly department: DepartmentId }
  | { readonly kind: "speed"; readonly department: DepartmentId; readonly bonus: number }
  | { readonly kind: "growth"; readonly bonus: number }
  | { readonly kind: "auto-replant" };

/** Something built or written once and kept for good. What Dev writes is named as the file it is. */
export type Unlock = {
  readonly name: string;
  readonly gives: string;
  readonly effects: readonly Effect[];
};

const speed = (department: DepartmentId): readonly Effect[] => [
  { kind: "speed", department, bonus: 0.05 },
];

const table = {
  "badge-cloner": {
    name: "Badge cloner",
    gives: "Opens Break-ins",
    effects: [{ kind: "open", department: "breakins" }],
  },
  "dump-map": {
    name: "dump-m4p.kml",
    gives: "Scavenging 5% faster",
    effects: speed("scavenging"),
  },
  "reflow-profile": {
    name: "refl0w.cfg",
    gives: "Cleaning 5% faster",
    effects: speed("cleaning"),
  },
  jigs: { name: "j1gs.stl", gives: "Hardware 5% faster", effects: speed("hardware") },
  "door-codes": {
    name: "d00r-c0des.txt",
    gives: "Break-ins 5% faster",
    effects: speed("breakins"),
  },
  "capture-filters": {
    name: "f1lters.pcap",
    gives: "Recon 5% faster",
    effects: speed("recon"),
  },
  "floor-plan": {
    name: "fl00rplan.dwg",
    gives: "Build-out 5% faster",
    effects: speed("buildout"),
  },
  "grow-lights": {
    name: "gr0w-l1ghts.ino",
    gives: "Beds grow 10% faster",
    effects: [{ kind: "growth", bonus: 0.1 }],
  },
  "auto-replant": {
    name: "repl4nt.cron",
    gives: "Beds replant themselves",
    effects: [{ kind: "auto-replant" }],
  },
} as const satisfies Record<string, Unlock>;

export type UnlockId = keyof typeof table;
export const UNLOCKS: Readonly<Record<UnlockId, Unlock>> = table;
export const UNLOCK_IDS = idsOf(table);
