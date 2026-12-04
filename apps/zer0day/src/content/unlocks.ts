// Unlocks: tools built or written once and kept, and what each changes.

import type { DepartmentId } from "./departments.ts";
import type { PayloadType } from "./ops.ts";
import { idsOf } from "./table.ts";

/** What owning an unlock changes. */
export type Effect =
  | { readonly kind: "open"; readonly department: DepartmentId }
  | { readonly kind: "speed"; readonly department: DepartmentId; readonly bonus: number }
  | { readonly kind: "growth"; readonly bonus: number }
  | { readonly kind: "auto-replant" }
  /** Added to a payload type's damage multiplier. */
  | { readonly kind: "damage"; readonly type: PayloadType; readonly bonus: number }
  /** Added to the share of uptime a patch gives back. */
  | { readonly kind: "patch"; readonly bonus: number }
  /** The share taken off every hop's time. */
  | { readonly kind: "hop"; readonly bonus: number }
  /** Added to how fast bots at home are rebuilt. */
  | { readonly kind: "rebuild"; readonly bonus: number }
  /** Added to the share of a bot's firewall that comes back each second. */
  | { readonly kind: "firewall"; readonly bonus: number }
  | { readonly kind: "cell-slot" };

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
  hotfix: {
    name: "h0tf1x.diff",
    gives: "Patches give back 50% of uptime",
    effects: [{ kind: "patch", bonus: 0.1 }],
  },
  "route-table": {
    name: "r0ute-t4ble.conf",
    gives: "Hops take 20% less time",
    effects: [{ kind: "hop", bonus: 0.2 }],
  },
  "flood-gate": {
    name: "fl00d-g4te.c",
    gives: "Floods hit 10% harder",
    effects: [{ kind: "damage", type: "flood", bonus: 0.1 }],
  },
  shellcode: {
    name: "sh3llc0de.asm",
    gives: "Exploits hit 10% harder",
    effects: [{ kind: "damage", type: "exploit", bonus: 0.1 }],
  },
  "bait-kit": {
    name: "b41t-k1t.html",
    gives: "Lures hit 10% harder",
    effects: [{ kind: "damage", type: "lure", bonus: 0.1 }],
  },
  reimage: {
    name: "r3image.iso",
    gives: "Bots at home rebuilt 50% faster",
    effects: [{ kind: "rebuild", bonus: 0.5 }],
  },
  iptables: {
    name: "iptabl3s.rules",
    gives: "Firewalls come back 3% a second",
    effects: [{ kind: "firewall", bonus: 0.01 }],
  },
  modular: {
    name: "m0dul4r.yaml",
    gives: "A fourth add-on slot in every cell",
    effects: [{ kind: "cell-slot" }],
  },
} as const satisfies Record<string, Unlock>;

export type UnlockId = keyof typeof table;
export const UNLOCKS: Readonly<Record<UnlockId, Unlock>> = table;
export const UNLOCK_IDS = idsOf(table);
