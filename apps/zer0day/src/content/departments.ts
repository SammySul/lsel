// The departments, what opens each, and what mastery of an item gives in it.

import type { RoomId } from "./rooms.ts";
import { idsOf } from "./table.ts";

/** What mastery of an item does in a department: a chance of twice the output, of keeping the input, or of twice a sale's coin. */
export type MasteryStyle = "extra-output" | "keep-input" | "extra-coin";

/** A room at a level, or an unlock whose effect opens the department (the unlock names it, not the reverse). */
export type Requirement =
  | { readonly kind: "room"; readonly room: RoomId; readonly level: number }
  | { readonly kind: "unlock" };

export type Department = {
  readonly name: string;
  /** What it is for and how it works, in one line. */
  readonly about: string;
  readonly key: string;
  /** What opens it. */
  readonly needs: Requirement;
  /** Null while nothing in the department can be repeated, so nothing can be mastered. */
  readonly mastery: MasteryStyle | null;
};

const built = (room: RoomId): Requirement => ({ kind: "room", room, level: 1 });

// in the order of the rail and of the keys 1 to 0
const table = {
  scavenging: {
    name: "Scavenging",
    about:
      "Pick over the dumps for e-waste and catch the rain off the roof. Nothing goes in, and a job runs until you stop it.",
    key: "1",
    needs: built("freight-elevator"),
    mastery: "extra-output",
  },
  breakins: {
    name: "Break-ins",
    about:
      "Walk in after hours on a cloned badge. Each haul is one find, picked at random from the list.",
    key: "2",
    needs: { kind: "unlock" },
    mastery: "extra-output",
  },
  lifting: {
    name: "Lifting",
    about:
      "Lift handsets from kiosks and coat pockets. Nothing goes in, and a job runs until you stop it.",
    key: "3",
    needs: built("faraday-cage"),
    mastery: "extra-output",
  },
  hydroponics: {
    name: "Hydroponics",
    about:
      "Beds grow crops on their own; crew turn the harvest into meals. Crew at work eat the best meal there is and work 10% faster while fed: an hour for a meal, longer for better ones.",
    key: "4",
    needs: built("growroom"),
    mastery: "extra-output",
  },
  cleaning: {
    name: "Cleaning",
    about:
      "Turns e-waste, runoff and handsets into chips, water and burners. Mastery here can keep the input instead of using it.",
    key: "5",
    needs: built("cleanroom"),
    mastery: "keep-input",
  },
  hardware: {
    name: "Hardware",
    about: "Builds parts and tools from chips, and a botnet's payloads, defenses and patches.",
    key: "6",
    needs: built("workbench"),
    mastery: "extra-output",
  },
  buildout: {
    name: "Build-out",
    about:
      "Builds the floor's rooms, implants, cell kits and rigs. A stopped project keeps its progress. No room goes above the Server closet's level.",
    key: "7",
    needs: built("closet"),
    mastery: null,
  },
  recon: {
    name: "Recon",
    about: "Scans for data, and maps links to the next nodes.",
    key: "8",
    needs: built("antenna"),
    mastery: "extra-output",
  },
  dev: {
    name: "Dev",
    about: "Spends data on tools that are kept for good.",
    key: "9",
    needs: built("desk"),
    mastery: null,
  },
  fencing: {
    name: "Fencing",
    about:
      "Moves goods through faction markets for coin, or buys what you lack. Selling the same good again pays less; its price recovers over time.",
    key: "0",
    needs: built("dead-drop"),
    mastery: "extra-coin",
  },
} as const satisfies Record<string, Department>;

export type DepartmentId = keyof typeof table;
export const DEPARTMENTS: Readonly<Record<DepartmentId, Department>> = table;
export const DEPARTMENT_IDS = idsOf(table);
