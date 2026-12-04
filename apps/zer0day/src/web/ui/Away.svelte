<!-- Catching up on time away behind a bar, then what changed in it. -->
<script lang="ts">
import { tear } from "@sammysul/lsel";
import type { GameMap } from "../../sim/map.ts";
import type { Game } from "../game.svelte.ts";
import { span } from "./format.ts";
import { summaryLines } from "./summary.ts";

let { game, map }: { game: Game; map: GameMap } = $props();
</script>

{#if game.catching !== null}
  {@const { done, total, awayMs } = game.catching}
  <aside class="panel" aria-label="Catching up">
    <p>Catching up on {span(awayMs)} away</p>
    <div
      class="bar"
      role="progressbar"
      aria-label="Catching up"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow={Math.round((done / total) * 100)}
    >
      <div style:width="{(done / total) * 100}%"></div>
    </div>
  </aside>
{/if}
{#if game.summary !== null}
  <aside class="panel" aria-label="While you were away" {@attach tear()}>
    <h2>While you were away</h2>
    <p class="dim">{span(game.summary.awayMs)}</p>
    <ul>
      {#each summaryLines(game.summary, map) as line, i (i)}
        <li>{line}</li>
      {/each}
    </ul>
    <div class="line">
      <button type="button" onclick={game.dismissSummary}>Done <kbd>Esc</kbd></button>
    </div>
  </aside>
{/if}

<style>
  .panel {
    padding: var(--space-4);
    border-bottom: var(--border);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  p,
  ul {
    margin: 0;
  }
  ul {
    padding-left: var(--space-4);
  }
  .line {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-3);
  }
  .dim {
    color: var(--subtle);
  }
  .bar {
    height: var(--space-2);
    background: var(--surface);
  }
  .bar div {
    height: 100%;
    background: var(--accent);
  }
</style>
