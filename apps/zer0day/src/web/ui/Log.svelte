<!-- The completion log: each part with how far along it is, and the whole as one percentage. -->
<script lang="ts">
import { count, percent } from "@sammysul/lsel";
import { completion, logParts } from "../../sim/completion.ts";
import type { Game } from "../game.svelte.ts";

let { game }: { game: Game } = $props();

const parts = $derived(logParts(game.snapshot));
const whole = $derived(completion(game.snapshot));
</script>

<section class="lsel-appear">
  <header>
    <h2>Log</h2>
    <span>{percent(Math.floor(whole * 1000) / 1000)}</span>
  </header>
  <p class="dim">
    How much of the game you have seen through. Every part weighs the same; there is no reset and
    nothing to lose.
  </p>
  <dl>
    {#each parts as part (part.name)}
      <dt>{part.name}</dt>
      <dd>{count(part.have)} of {count(part.of)}</dd>
      <dd class="bar" aria-hidden="true">
        <span style:width={`${(part.have / part.of) * 100}%`}></span>
      </dd>
    {/each}
  </dl>
</section>

<style>
  section {
    padding: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-3);
    font-variant-numeric: tabular-nums;
  }
  p {
    margin: 0;
  }
  dl {
    margin: 0;
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr);
    align-items: center;
    gap: var(--space-2) var(--space-4);
    font-variant-numeric: tabular-nums;
  }
  dd {
    margin: 0;
    text-align: right;
  }
  .bar {
    height: 0.5em;
    border: var(--border);
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .dim {
    color: var(--subtle);
  }
</style>
