// The completion log: how much of the game has been found, mastered, beaten, taken, seen and hired.

import { ACTION_IDS } from "../content/actions.ts";
import { CREW_IDS } from "../content/crew.ts";
import { FACTION_IDS } from "../content/factions.ts";
import { ITEM_IDS } from "../content/items.ts";
import { HOSTILE_IDS, VAULT_IDS } from "../content/ops.ts";
import { STORY_IDS } from "../content/stories.ts";
import { HOME, mapOf } from "./map.ts";
import { MASTERY } from "./mastery.ts";
import { masterable, masteryLevel, ownerOf, protectorate } from "./rules.ts";
import type { Snapshot } from "./state.ts";

export type Part = { readonly name: string; readonly have: number; readonly of: number };

const MASTERABLE = ACTION_IDS.filter(masterable);
const FINDABLE = ITEM_IDS.filter((item) => item !== "coin");

/** Each part of the log, and how far along it is. */
export function logParts(state: Snapshot): Part[] {
  const nodes = mapOf(state.seed).nodes.filter((node) => node.id !== HOME);
  const held = nodes.filter((node) => {
    const owner = ownerOf(state, node.id);
    if (owner === "you") return true;
    return FACTION_IDS.some((faction) => faction === owner && protectorate(state, faction));
  });
  return [
    {
      name: "Items found",
      have: FINDABLE.filter((i) => state.found.includes(i)).length,
      of: FINDABLE.length,
    },
    {
      name: "Masteries at 99",
      have: MASTERABLE.filter((id) => masteryLevel(state, id) >= MASTERY.max).length,
      of: MASTERABLE.length,
    },
    { name: "Hostiles beaten", have: state.beaten.length, of: HOSTILE_IDS.length },
    { name: "Nodes held", have: held.length, of: nodes.length },
    { name: "Vaults cleared", have: state.vaults.length, of: VAULT_IDS.length },
    { name: "Events seen", have: state.seen.length, of: STORY_IDS.length },
    { name: "Crew", have: state.crew.length, of: CREW_IDS.length },
  ];
}

/** The whole log as one share, 0 to 1: every part weighs the same. */
export function completion(state: Snapshot): number {
  const parts = logParts(state);
  return parts.reduce((sum, part) => sum + part.have / part.of, 0) / parts.length;
}
