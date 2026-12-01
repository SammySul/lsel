<!-- The ? overlay listing every key the screen answers, set like the app's man page; it tears in as it opens. -->
<script lang="ts">
import { activeBindings, keyHelp, keyName, keysOf } from "./keys.svelte.ts";

interface Props {
  /** The app, as its man page is headed: `NAME(1)`. */
  name: string;
  version: string;
}

let { name, version }: Props = $props();

let dialog: HTMLDialogElement | undefined = $state();

// `?` itself is the last line, with Esc
const list = $derived(keyHelp.open ? activeBindings().filter((b) => b.key !== "?") : []);

$effect(() => {
  if (!dialog) return;
  if (keyHelp.open && !dialog.open) dialog.showModal();
  if (!keyHelp.open && dialog.open) dialog.close();
});
</script>

<dialog
  bind:this={dialog}
  class="lsel-keys"
  aria-label="Keys"
  onclose={() => (keyHelp.open = false)}
>
  <div class="head">
    <span class="key">{name.toUpperCase()}(1)</span>
    <span>lsel apps</span>
  </div>
  <h2>KEYS</h2>
  <dl>
    {#each list as b (keysOf(b)[0])}
      {@const all = keysOf(b)}
      <dt>{#each all as k, i (k)}{#if i > 0}{", "}{/if}<span class="key">{keyName(k)}</span>{/each}</dt>
      <dd>{b.label}</dd>
    {/each}
    <dt><span class="key">?</span>, <span class="key">Esc</span></dt>
    <dd>Close this list</dd>
  </dl>
  <div class="foot">{name} v{version}</div>
</dialog>

<style>
  /* a man page: the machine's face throughout, keys in the accent, the version at the foot */
  .lsel-keys {
    display: grid;
    gap: var(--space-3);
    min-width: min(420px, calc(100vw - 2 * var(--space-4)));
    max-height: calc(100vh - 2 * var(--space-6));
    padding: var(--space-4) var(--space-5);
    color: var(--text);
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    background: var(--base);
    border: var(--border);
  }
  .lsel-keys:not([open]) {
    display: none;
  }
  .lsel-keys[open] {
    animation: lsel-tear var(--motion) steps(1, end) both;
  }
  .lsel-keys::backdrop {
    background: none;
  }
  .head,
  .foot {
    display: flex;
    gap: var(--space-5);
    justify-content: space-between;
    color: var(--subtle);
  }
  h2 {
    margin: var(--space-2) 0 0;
    color: var(--accent);
    font-family: inherit;
    font-size: inherit;
    font-weight: normal;
  }
  dl {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--space-1) var(--space-5);
    margin: 0 0 0 var(--space-5);
  }
  dt {
    white-space: nowrap;
  }
  dd {
    margin: 0;
  }
  .key {
    color: var(--accent);
  }
  .foot {
    margin-top: var(--space-2);
  }
</style>
