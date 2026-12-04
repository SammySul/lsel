<!-- The choice between two saves that both moved on: this device's and the synced one. -->
<script lang="ts">
import { tear, when } from "@sammysul/lsel";
import type { createSync } from "../sync.svelte.ts";
import { span } from "./format.ts";

let { sync }: { sync: ReturnType<typeof createSync> } = $props();
</script>

{#if sync.status.kind === "conflict"}
  {@const { mine, theirs } = sync.status}
  <aside class="panel" aria-label="Choose a save" {@attach tear()}>
    <h2>Two saves</h2>
    <p>This device and the synced save have both moved on. Which one continues?</p>
    <dl>
      <dt>This device</dt>
      <dd>Played {span(mine.playedMs)}, saved {when(mine.savedAt)}</dd>
      <dt>Synced</dt>
      <dd>Played {span(theirs.playedMs)}, saved {when(theirs.savedAt)}</dd>
    </dl>
    <div class="line">
      <button type="button" onclick={sync.useTheirs}>Use the synced one</button>
      <button type="button" onclick={sync.keepMine}>Keep this device's</button>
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
  p {
    margin: 0;
  }
  .line {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-3);
  }
  dl {
    margin: 0;
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: var(--space-2) var(--space-4);
  }
  dd {
    margin: 0;
  }
</style>
