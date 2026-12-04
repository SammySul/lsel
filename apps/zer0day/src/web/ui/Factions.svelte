<!-- The factions met: standing and rank, contracts and the bounty, gifts, crew to hire, war and peace. -->
<script lang="ts">
import { count, percent } from "@sammysul/lsel";
import { bountyTokens, OFFERS, REROLL_COST, TOKENS } from "../../content/contracts.ts";
import { CREW, CREW_IDS } from "../../content/crew.ts";
import { DEPARTMENTS } from "../../content/departments.ts";
import {
  CHARTERS,
  FACTION_IDS,
  FACTIONS,
  type FactionId,
  GIFT_AMOUNT,
  PRICES,
  RANKS,
} from "../../content/factions.ts";
import { HOSTILES } from "../../content/ops.ts";
import { giftWorth, hireable, tribute } from "../../sim/factions.ts";
import { mapOf, nodeOf } from "../../sim/map.ts";
import {
  atWar,
  capstone,
  conquered,
  marketOpen,
  met,
  missing,
  protectorate,
  rankOf,
  standingOf,
} from "../../sim/rules.ts";
import type { Contract } from "../../sim/state.ts";
import type { Game } from "../game.svelte.ts";
import { OWNER_MARKS } from "../scene/netmap.ts";
import { common, stacks } from "./format.ts";

let { game }: { game: Game } = $props();

const snapshot = $derived(game.snapshot);
const map = $derived(mapOf(snapshot.seed));
const known = $derived(FACTION_IDS.filter((faction) => met(snapshot, faction)));

const rankName = (faction: FactionId) =>
  RANKS.find((rank) => rank.id === rankOf(snapshot, faction))?.name ?? "";

/** What the next rank up opens, and how far off it is. */
function next(faction: FactionId): string {
  const standing = standingOf(snapshot, faction);
  const rank = RANKS.find((r) => r.from > standing);
  return rank === undefined ? "" : `${rank.name} at ${rank.from}: ${rank.opens.toLowerCase()}`;
}

function prices(faction: FactionId): string {
  const { sell, buy } = PRICES[rankOf(snapshot, faction)];
  const doubled = capstone(snapshot, "conglomerate") ? ", doubled by the charter" : "";
  return `Sales pay ${percent(sell)}${doubled}, purchases cost ${percent(buy)}`;
}

function describe(contract: Contract): string {
  if (contract.kind === "bounty") {
    const { name } = HOSTILES[contract.hostile];
    return `Knock ${contract.amount} ${common(name)}s offline at ${nodeOf(map, contract.node).name}`;
  }
  const what = stacks([{ item: contract.item, amount: contract.amount }]);
  if (contract.kind === "charter") {
    return `Charter ${(snapshot.charters[contract.faction] ?? 0) + 1} of ${CHARTERS}: ${what}`;
  }
  const verb = { delivery: "Deliver", scan: "Hand over", build: "Build" }[contract.kind];
  return `${verb} ${what}`;
}

/** What a contract pays: coin, and a bounty its faction's tokens too. */
function reward(contract: Contract): string {
  const coin = `${count(contract.coin)} coin`;
  if (contract.kind !== "bounty") return coin;
  const tokens = [{ item: TOKENS[contract.faction], amount: bountyTokens(contract.amount) }];
  return `${coin} and ${stacks(tokens)}`;
}

const canFulfill = (contract: Contract) =>
  contract.kind === "bounty"
    ? snapshot.bounty === null
    : missing(snapshot, [{ item: contract.item, amount: contract.amount }]).length === 0;

const hires = (faction: FactionId) =>
  CREW_IDS.filter((id) => {
    const { from } = CREW[id];
    return from.kind === "hire" && from.faction === faction && !snapshot.crew.includes(id);
  });
</script>

<section class="lsel-appear">
  <header>
    <h2>Factions</h2>
    <span>{known.length} met</span>
  </header>
  <p class="dim">
    Standing runs from −100 to 100. Runs through a faction's market, contracts and gifts raise it,
    and every gain costs its rival a quarter as much. A faction trusts you at 25, and allies with you
    at 70, but not while you are allied with its rival.
  </p>

  {#if snapshot.bounty !== null}
    {@const bounty = snapshot.bounty}
    <div class="box">
      <div class="line">
        <h3>Bounty for {common(FACTIONS[bounty.faction].name)}</h3>
        <button type="button" onclick={() => game.send({ kind: "drop-bounty" })}>Drop it</button>
      </div>
      <p>{describe(bounty)}: {bounty.beaten} of {bounty.amount}, for {reward(bounty)}.</p>
    </div>
  {/if}

  {#each known as faction (faction)}
    {@const { mark } = OWNER_MARKS[faction]}
    {@const gone = conquered(snapshot, faction)}
    {@const war = atWar(snapshot, faction)}
    {@const offers = snapshot.contracts.flatMap((c, index) => (c.faction === faction ? [{ c, index }] : []))}
    <article class="box" aria-label={FACTIONS[faction].name}>
      <div class="line">
        <h3>{mark} {FACTIONS[faction].name}</h3>
        <span>
          {#if gone}Gone{:else if protectorate(snapshot, faction)}Protectorate{:else}{rankName(faction)} · {Math.round(standingOf(snapshot, faction))}{/if}
        </span>
      </div>
      <p class="dim">{FACTIONS[faction].who}</p>
      {#if gone}
        <p>Every node it held is yours.</p>
      {:else if war}
        <p class="note">At war: its market is closed, and it raids your cells next to its nodes.</p>
        <div class="line">
          <span>Peace costs {count(tribute(snapshot, faction))} coin.</span>
          <button
            type="button"
            disabled={(snapshot.items.coin ?? 0) < tribute(snapshot, faction)}
            onclick={() => game.send({ kind: "peace", faction })}
          >
            Pay for peace
          </button>
        </div>
      {:else}
        {#if marketOpen(snapshot, faction)}
          <p>{prices(faction)}.</p>
        {:else}
          <p class="note">Hostile: the market is closed until standing is back over −50.</p>
        {/if}
        {#if next(faction) !== ""}<p class="dim">{next(faction)}.</p>{/if}
        <p class={capstone(snapshot, faction) ? "" : "dim"}>
          {FACTIONS[faction].capstone.name}, at Allied: {FACTIONS[faction].capstone.gives.toLowerCase()}{capstone(snapshot, faction) ? " (yours)" : ""}.
        </p>

        {#if offers.length > 0}
          <ul>
            {#each offers as { c, index } (index)}
              <li class="line">
                <span>{describe(c)}: {reward(c)}</span>
                <button type="button" disabled={!canFulfill(c)} onclick={() => game.send({ kind: "fulfill", contract: index })}>
                  {c.kind === "bounty" ? "Take it" : "Hand over"}
                </button>
              </li>
            {/each}
          </ul>
          <div class="line">
            <span class="dim">{OFFERS} offers at a time, new ones every day.</span>
            <button
              type="button"
              disabled={(snapshot.items.coin ?? 0) < REROLL_COST}
              onclick={() => game.send({ kind: "reroll", faction })}
            >
              New offers, {REROLL_COST} coin
            </button>
          </div>
        {:else if marketOpen(snapshot, faction)}
          <p class="dim">Contracts open at Neutral, −9.</p>
        {/if}

        {#if marketOpen(snapshot, faction) && !protectorate(snapshot, faction)}
          {@const gift = [{ item: FACTIONS[faction].values, amount: GIFT_AMOUNT }]}
          <div class="line">
            <span>Gift {stacks(gift)}: +{giftWorth(snapshot, faction)} today</span>
            <button
              type="button"
              disabled={missing(snapshot, gift).length > 0}
              onclick={() => game.send({ kind: "gift", faction })}
            >
              Give
            </button>
          </div>
        {/if}

        {#each hires(faction) as id (id)}
          {@const { from, specialty, name } = CREW[id]}
          <div class="line">
            <span>
              {name}: {specialty.department === "all" ? "everything" : DEPARTMENTS[specialty.department].name.toLowerCase()}
              +{percent(specialty.bonus)}{from.kind === "hire" ? `, ${count(from.coin)} coin` : ""}
            </span>
            <button
              type="button"
              disabled={!hireable(snapshot, id) || (from.kind === "hire" && (snapshot.items.coin ?? 0) < from.coin)}
              onclick={() => game.send({ kind: "hire", crew: id })}
            >
              Hire
            </button>
          </div>
        {/each}
      {/if}
    </article>
  {:else}
    <p>No faction knows you yet: Recon traces the links to their nodes.</p>
  {/each}
</section>

<style>
  section {
    padding: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  header,
  .line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-3);
  }
  .line button {
    flex: none;
    white-space: nowrap;
  }
  p,
  h3 {
    margin: 0;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .box {
    padding: var(--space-3);
    border: var(--border);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    font-variant-numeric: tabular-nums;
  }
  .dim {
    color: var(--subtle);
  }
  .note {
    color: var(--warning);
  }
</style>
