<!-- The inbox: the events waiting, each with its choices and what every choice does. -->
<script lang="ts">
import { count } from "@sammysul/lsel";
import { CREW } from "../../content/crew.ts";
import { FACTIONS } from "../../content/factions.ts";
import { ITEMS } from "../../content/items.ts";
import { INBOX_SIZE, type Outcome, STORIES } from "../../content/stories.ts";
import { affordable } from "../../sim/stories.ts";
import type { Game } from "../game.svelte.ts";
import { common } from "./format.ts";

let { game }: { game: Game } = $props();

const snapshot = $derived(game.snapshot);

function effect(outcome: Outcome): string {
  switch (outcome.kind) {
    case "standing":
      return `${common(FACTIONS[outcome.faction].name)} ${outcome.amount > 0 ? "+" : "−"}${Math.abs(outcome.amount)}`;
    case "items": {
      const { name } = ITEMS[outcome.item];
      return `${outcome.amount > 0 ? "+" : "−"}${count(Math.abs(outcome.amount))} ${name.toLowerCase()}`;
    }
    case "crew":
      return `${CREW[outcome.crew].name} joins`;
    case "raid":
      return "a raid on a cell";
    default: {
      const _exhaustive: never = outcome;
      return "";
    }
  }
}

const effects = (outcomes: readonly Outcome[]) =>
  outcomes.length === 0 ? "nothing" : outcomes.map(effect).join(", ");
</script>

<section class="lsel-appear">
  <header>
    <h2>Inbox</h2>
    <span>{snapshot.inbox.length} of {INBOX_SIZE}</span>
  </header>
  <p class="dim">
    Something comes up every 2 to 4 hours the game is open, never while it is away. Up to five wait
    here, and none expire; nothing new arrives while the inbox is full.
  </p>
  {#each snapshot.inbox as id (id)}
    {@const story = STORIES[id]}
    <article class="box" aria-label={story.title}>
      <h3>{story.title}</h3>
      <p>{story.text}</p>
      <ul>
        {#each story.choices as choice, index (index)}
          <li class="line">
            <span>{choice.label}: <span class="dim">{effects(choice.outcomes)}</span></span>
            <button
              type="button"
              disabled={!affordable(snapshot, choice)}
              onclick={() => game.send({ kind: "choose", story: id, choice: index })}
            >
              Choose
            </button>
          </li>
        {/each}
      </ul>
    </article>
  {:else}
    <p>Nothing waiting.</p>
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
  }
  .dim {
    color: var(--subtle);
  }
</style>
