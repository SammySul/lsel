// The balance simulator's dealings with factions: gifts, contracts, bounties and charters for one of each rival pair, and hiring.

import { OFFERS } from "../content/contracts.ts";
import { CREW, CREW_IDS } from "../content/crew.ts";
import { FACTIONS, type FactionId, GIFT_AMOUNT, GIFT_STANDING } from "../content/factions.ts";
import type { ItemId } from "../content/items.ts";
import { RIGS } from "../content/ops.ts";
import type { Command } from "./commands.ts";
import { hireable } from "./factions.ts";
import type { Mind } from "./fleet.ts";
import { mapOf, nodeOf } from "./map.ts";
import { access, crewSlots, marketOpen, protectorate, rankOf } from "./rules.ts";
import type { GameState } from "./state.ts";

/** One of each rival pair: the Conglomerate, as the Commons come to trust you through Fencing anyway, and the Bureau, met first of its pair. */
export const WORKED: readonly FactionId[] = ["conglomerate", "bureau"];

/** Their rivals, whose nodes are attacked only to open the map. */
export const ENEMIES: readonly FactionId[] = WORKED.map((faction) => FACTIONS[faction].rival);

/** What a gift or a hand-over leaves in the lockers for the crew's own jobs. */
const RESERVE = 40;

const courting = (state: GameState, faction: FactionId) =>
  marketOpen(state, faction) && !protectorate(state, faction);

/** What to make for gifts and charters: what each faction worked values, while short of it. */
export function giftJobs(state: GameState): ItemId[] {
  if (!access(state, 2)) return [];
  return WORKED.filter(
    (faction) =>
      courting(state, faction) && (state.items[FACTIONS[faction].values] ?? 0) < 3 * RESERVE,
  ).map((faction) => FACTIONS[faction].values);
}

/** The strongest rig tier any botnet runs. */
const reach = (state: GameState) =>
  Math.max(0, ...state.botnets.flatMap((net) => net.bots.map((bot) => RIGS[bot.rig].tier)));

/** Gifts, hand-overs, charters and bounties for the factions worked, and crew for empty job slots. */
export function deal(state: GameState, mind: Mind, act: (command: Command) => void): void {
  if (mind.done.day !== state.day) mind.done = { day: state.day, by: {} };
  for (const faction of WORKED) {
    if (!courting(state, faction)) continue;
    const values = FACTIONS[faction].values;
    // past the day's diminishing steps a gift is worth too little to keep giving
    const gifts = GIFT_STANDING.length - (state.gifts[faction] ?? 0);
    for (let i = 0; i < gifts && rankOf(state, faction) !== "allied"; i++) {
      if ((state.items[values] ?? 0) < GIFT_AMOUNT + RESERVE) break;
      act({ kind: "gift", faction });
    }
    for (let i = state.contracts.length - 1; i >= 0; i--) {
      const contract = state.contracts[i];
      if (contract === undefined || contract.faction !== faction) continue;
      if (contract.kind === "bounty") {
        const tier = nodeOf(mapOf(state.seed), contract.node).tier;
        if (state.bounty === null && tier <= reach(state)) act({ kind: "fulfill", contract: i });
        continue;
      }
      // a done offer is replaced at once; a player takes about a day's three, and one charter
      const done = mind.done.by[faction] ?? 0;
      if (done >= (contract.kind === "charter" ? 1 : OFFERS)) continue;
      const reserve = contract.kind === "charter" ? 0 : RESERVE;
      if ((state.items[contract.item] ?? 0) >= contract.amount + reserve) {
        act({ kind: "fulfill", contract: i });
        mind.done.by[faction] = done + 1;
      }
    }
  }
  for (const crew of CREW_IDS) {
    if (state.crew.length >= crewSlots(state)) break;
    const { from } = CREW[crew];
    if (from.kind !== "hire" || !hireable(state, crew)) continue;
    if ((state.items.coin ?? 0) >= from.coin) act({ kind: "hire", crew });
  }
}
