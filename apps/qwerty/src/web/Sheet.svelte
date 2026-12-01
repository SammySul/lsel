<!-- The related posts of the post on screen, as a strip of picks over the foot of the post; one picked opens over the feed. -->
<script lang="ts">
import { Picture, type Resource, Status, tear } from "@sammysul/lsel";
import { SOURCE_NAMES } from "../shared/types.ts";
import { media } from "./lib/api.ts";
import type { Related } from "./lib/related.svelte.ts";

interface Props {
  related: Related;
  /** The card a key would open. */
  selected: number;
  onpick(i: number): void;
  onclose(): void;
}

let { related, selected, onpick, onclose }: Props = $props();

let strip: HTMLElement | undefined = $state();

// the asking, in the shape the status line reads
const asking: Resource<unknown> = {
  get value() {
    return null;
  },
  get error() {
    return related.error;
  },
  get loading() {
    return related.pending && related.posts.length === 0;
  },
  get pending() {
    return related.pending;
  },
  at: null,
  reload: () => related.ask(),
};

$effect(() => {
  strip?.children[selected]?.scrollIntoView({ block: "nearest", inline: "nearest" });
});
</script>

<section class="sheet" aria-label="Related to {related.of.title}" {@attach tear()}>
  <div class="head">
    <h3>Related to {related.of.title}</h3>
    <button type="button" onclick={onclose}>Close <kbd>h</kbd></button>
  </div>
  <ul class="strip" bind:this={strip}>
    {#each related.posts as post, i (post.id)}
      <li aria-current={i === selected}>
        <button type="button" onclick={() => onpick(i)}>
          <span class="thumb"><Picture src={media(post.image)} alt="" fit="cover" /></span>
          <span class="title">{post.title}</span>
        </button>
      </li>
    {/each}
  </ul>
  <Status of={asking} waiting="Asking {SOURCE_NAMES[related.of.source].name}…" />
</section>

<style>
  .sheet {
    position: absolute;
    inset: auto 0 0;
    z-index: 1;
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3) 0;
    background: var(--raise);
    border-top: var(--border);
  }
  .head {
    display: flex;
    gap: var(--space-3);
    align-items: center;
    justify-content: space-between;
    padding: 0 var(--space-3);
  }
  h3 {
    flex: 1;
    min-width: 0;
    margin: 0;
    overflow: hidden;
    color: var(--subtle);
    font-size: var(--text-sm);
    font-weight: normal;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .head button {
    flex: none;
  }
  /* one row of picks that scrolls sideways; never more than the strip is tall */
  .strip {
    display: flex;
    gap: var(--space-2);
    margin: 0;
    padding: 0 var(--space-3);
    overflow-x: auto;
    list-style: none;
    scroll-snap-type: x proximity;
  }
  li {
    flex: none;
    width: 9rem;
    scroll-snap-align: start;
  }
  li button {
    display: grid;
    gap: var(--space-1);
    width: 100%;
    padding: var(--space-1);
    text-align: left;
  }
  li[aria-current="true"] button {
    border-color: var(--accent);
  }
  .thumb {
    display: block;
    height: 8rem;
  }
  .title {
    overflow: hidden;
    font-size: var(--text-xs);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .sheet :global(.lsel-status) {
    padding: 0 var(--space-3);
  }
</style>
