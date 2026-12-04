// Unlocks: tools and capstones built or written once and kept, and what each changes.

import type { Action } from "./action.ts";
import type { DepartmentId } from "./departments.ts";
import { DEFENSES, PAYLOADS, type PayloadType } from "./ops.ts";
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
  | { readonly kind: "cell-slot" }
  /** Added to what each bar of a department's item jobs makes. */
  | { readonly kind: "yield"; readonly department: DepartmentId; readonly bonus: number }
  /** Added to the burners a bar makes. */
  | { readonly kind: "burners"; readonly bonus: number }
  /** Rolls added to every loot table's one. */
  | { readonly kind: "rolls"; readonly bonus: number }
  /** Multiplies a department's mastery chance. */
  | { readonly kind: "chance"; readonly department: DepartmentId; readonly factor: number }
  /** Multiplies how fast one kind of work goes. */
  | { readonly kind: "pace"; readonly work: Work; readonly factor: number }
  /** Multiplies the data a Dev tool costs. */
  | { readonly kind: "data-cost"; readonly factor: number }
  /** Added to what a sale pays. */
  | { readonly kind: "sale"; readonly bonus: number };

/** Work a capstone speeds up: payloads and defenses, room levels, traces. */
export type Work = "gear" | "room" | "trace";

/** Whether an action is that kind of work. */
export function isWork(action: Action, work: Work): boolean {
  const { result } = action;
  if (work === "room") return result.kind === "room";
  if (work === "trace") return result.kind === "reveal";
  return (
    result.kind === "items" &&
    result.outputs.some(({ item }) => item in PAYLOADS || item in DEFENSES)
  );
}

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
  "hand-truck": {
    name: "Hand truck",
    gives: "Scavenging runs bring back twice as much",
    effects: [{ kind: "yield", department: "scavenging", bonus: 1 }],
  },
  "master-key": {
    name: "Master key",
    gives: "Every break-in takes two finds",
    effects: [{ kind: "rolls", bonus: 1 }],
  },
  "sim-splitter": {
    name: "SIM splitter",
    gives: "Burners come out double",
    effects: [{ kind: "burners", bonus: 1 }],
  },
  "co2-tank": {
    name: "CO2 tank",
    gives: "Beds grow 100% faster",
    effects: [{ kind: "growth", bonus: 1 }],
  },
  "solvent-still": {
    name: "Solvent still",
    gives: "Twice the chance to keep the input",
    effects: [{ kind: "chance", department: "cleaning", factor: 2 }],
  },
  "pick-and-place": {
    name: "Pick-and-place",
    gives: "Payloads and defenses build twice as fast",
    effects: [{ kind: "pace", work: "gear", factor: 2 }],
  },
  "scissor-lift": {
    name: "Scissor lift",
    gives: "Rooms build in half the time",
    effects: [{ kind: "pace", work: "room", factor: 2 }],
  },
  "dish-array": {
    name: "Dish array",
    gives: "Traces take half the time",
    effects: [{ kind: "pace", work: "trace", factor: 2 }],
  },
  "shared-lib": {
    name: "sh4red-l1b.so",
    gives: "Tools cost half the data",
    effects: [{ kind: "data-cost", factor: 0.5 }],
  },
  "buyer-list": {
    name: "Buyer list",
    gives: "Sales pay 25% more",
    effects: [{ kind: "sale", bonus: 0.25 }],
  },
} as const satisfies Record<string, Unlock>;

export type UnlockId = keyof typeof table;
export const UNLOCKS: Readonly<Record<UnlockId, Unlock>> = table;
export const UNLOCK_IDS = idsOf(table);
