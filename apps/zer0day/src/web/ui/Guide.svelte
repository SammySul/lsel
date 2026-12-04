<!-- The help panel: how the game works, a line per idea, and the two volumes. -->
<script lang="ts">
import { tear } from "@sammysul/lsel";
import type { Sound } from "../sound/sound.svelte.ts";
import { GUIDE } from "./guide.ts";

let { sound }: { sound: Sound } = $props();
</script>

<section class="guide" aria-label="Guide" {@attach tear()}>
  <h2>How it works</h2>
  <dl class="terms">
    {#each GUIDE as [term, text] (term)}
      <dt>{term}</dt>
      <dd>{text}</dd>
    {/each}
  </dl>
  <p class="dim"><kbd>?</kbd> lists the keys.</p>
  <h2>Volume</h2>
  <div class="levels">
    {#each ["effects", "ambience"] as const as bus (bus)}
      <label for="level-{bus}">{bus === "effects" ? "Effects" : "Ambience"}</label>
      <input
        id="level-{bus}"
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={sound.settings[bus]}
        oninput={(event) => sound.setLevel(bus, event.currentTarget.valueAsNumber)}
      />
    {/each}
  </div>
</section>

<style>
  .guide {
    padding: var(--space-4);
    border-bottom: var(--border);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  dl,
  .levels {
    margin: 0;
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: var(--space-2) var(--space-4);
  }
  dd {
    margin: 0;
  }
  h2,
  p {
    margin: 0;
  }
  .terms {
    align-items: baseline;
  }
  .terms dd,
  .dim {
    color: var(--subtle);
  }
</style>
