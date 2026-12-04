<!-- Hydroponics' beds: each grows on its own timer, and an empty one is planted from here. -->
<script lang="ts">
import { keys } from "@sammysul/lsel";
import { CROP_IDS, CROPS } from "../../content/crops.ts";
import { growthSpeed, missing } from "../../sim/rules.ts";
import type { Game } from "../game.svelte.ts";
import { span, stacks } from "./format.ts";

let { game }: { game: Game } = $props();

const snapshot = $derived(game.snapshot);
const crop = CROP_IDS[0];
const beds = $derived(snapshot.beds);
const emptyBed = $derived(beds.indexOf(null));

function plant(bed: number): void {
  if (crop !== undefined && bed >= 0) game.send({ kind: "plant", bed, crop });
}

keys(() => [{ key: "b", label: "Plant an empty bed", run: () => plant(emptyBed) }]);
</script>

{#if beds.length > 0 && crop !== undefined}
  {@const short = missing(snapshot, CROPS[crop].cost)}
  <ul aria-label="Beds">
    {#each beds as bed, index (index)}
      <li>
        {#if bed === null}
          <div class="line">
            <span class="dim">Bed {index + 1}, empty</span>
            <button type="button" disabled={short.length > 0} onclick={() => plant(index)}>
              Plant {CROPS[crop].name.toLowerCase()} for {stacks(CROPS[crop].cost)}
              {#if index === emptyBed}<kbd>b</kbd>{/if}
            </button>
          </div>
        {:else}
          {@const grown = bed.progressMs / CROPS[bed.crop].growMs}
          {@const left = (CROPS[bed.crop].growMs - bed.progressMs) / growthSpeed(snapshot)}
          <div class="line">
            <span>Bed {index + 1}, {CROPS[bed.crop].name.toLowerCase()}</span>
            <span class="dim">{span(Math.ceil(left / 1000) * 1000)}</span>
          </div>
          <div
            class="bar"
            role="progressbar"
            aria-label="Bed {index + 1}"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={Math.round(grown * 100)}
          >
            <div style:width="{Math.min(grown, 1) * 100}%"></div>
          </div>
        {/if}
      </li>
    {/each}
  </ul>
{/if}

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  li {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3);
    border: var(--border);
  }
  .line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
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
