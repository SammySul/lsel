// What a written event is: its text, its choices, and what each choice does.

import type { CrewId } from "../crew.ts";
import type { FactionId } from "../factions.ts";
import type { ItemId } from "../items.ts";

/** What a choice does. A negative amount of an item is a cost: the choice can't be taken without it. */
export type Outcome =
  | { readonly kind: "standing"; readonly faction: FactionId; readonly amount: number }
  | { readonly kind: "items"; readonly item: ItemId; readonly amount: number }
  | { readonly kind: "crew"; readonly crew: CrewId }
  | { readonly kind: "raid" };

export type Choice = { readonly label: string; readonly outcomes: readonly Outcome[] };

/** An event: arrives only once every faction it names has been met, and a crew member it offers hasn't joined. */
export type Story = {
  readonly title: string;
  /** One or two dry sentences. */
  readonly text: string;
  readonly choices: readonly Choice[];
};

export const standing = (faction: FactionId, amount: number): Outcome => ({
  kind: "standing",
  faction,
  amount,
});
export const items = (item: ItemId, amount: number): Outcome => ({ kind: "items", item, amount });
export const crew = (id: CrewId): Outcome => ({ kind: "crew", crew: id });
/** A raid starts on a cell that borders hostile nodes, if there is one. */
export const raid: Outcome = { kind: "raid" };
