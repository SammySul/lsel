<!-- One post: its image over the start of its words, the credit its license asks for, and its link to share; swiped, tapped or keyed. -->
<script lang="ts">
import { Action, Picture } from "@sammysul/lsel";
import { type Post, SOURCE_NAMES } from "../shared/types.ts";
import { media } from "./lib/api.ts";
import { fit } from "./lib/text.ts";

interface Props {
  post: Post;
  /** The whole text, the image smaller. */
  more: boolean;
  /** The image full screen at its own size, panned by dragging, scrolling or the arrows. */
  zoomed: boolean;
  onswipe(step: 1 | -1): void;
  /** A tap on the image: zoom in or out. */
  onzoom(): void;
  /** A tap on the words: the rest of them, or back to the start. */
  onmore(): void;
}

let { post, more, zoomed, onswipe, onzoom, onmore }: Props = $props();

// a finger moved this far is a swipe, less than TAP a tap
const SWIPE = 48;
const TAP = 8;

let box: HTMLElement | undefined = $state();
let from:
  | { x: number; y: number; left: number; top: number; on: "image" | "text" | "other" }
  | undefined;

const source = $derived(SOURCE_NAMES[post.source]);
const credit = $derived(
  `${source.name}${source.text ? `, ${source.text}` : ""} · Image: ${post.credit}, ${post.license}`,
);
// a phone shares through its own sheet; elsewhere the link is copied
const share =
  typeof navigator.share === "function" && globalThis.matchMedia?.("(pointer: coarse)").matches;

function down(e: PointerEvent): void {
  const target = e.target as Element;
  // the whole text scrolls under a finger; a link or button keeps its own tap
  if (target.closest(".text.all, a, button") !== null) return;
  const on = target.closest(".image") ? "image" : target.closest(".text") ? "text" : "other";
  from = { x: e.clientX, y: e.clientY, left: box?.scrollLeft ?? 0, top: box?.scrollTop ?? 0, on };
  (e.currentTarget as Element).setPointerCapture(e.pointerId);
}

// a finger pans a zoomed image by scrolling it; a mouse drags it
function drag(e: PointerEvent): void {
  if (!zoomed || from === undefined || box === undefined || e.pointerType !== "mouse") return;
  box.scrollLeft = from.left - (e.clientX - from.x);
  box.scrollTop = from.top - (e.clientY - from.y);
}

function up(e: PointerEvent): void {
  if (from === undefined) return;
  const dx = e.clientX - from.x;
  const dy = e.clientY - from.y;
  const { on } = from;
  from = undefined;
  if (Math.abs(dx) < TAP && Math.abs(dy) < TAP) {
    if (on === "image") onzoom();
    else if (on === "text") onmore();
  } else if (!zoomed && Math.abs(dy) > SWIPE && Math.abs(dy) > Math.abs(dx)) {
    onswipe(dy < 0 ? 1 : -1);
  }
}

// zoomed, the image takes the arrow keys and opens on its middle
$effect(() => {
  if (!zoomed || box === undefined) return;
  const b = box;
  b.focus();
  const center = () => {
    b.scrollLeft = (b.scrollWidth - b.clientWidth) / 2;
    b.scrollTop = (b.scrollHeight - b.clientHeight) / 2;
  };
  center();
  const img = b.querySelector("img");
  img?.addEventListener("load", center, { once: true });
  return () => img?.removeEventListener("load", center);
});
</script>

<article
  class="post lsel-appear"
  class:more
  onpointerdown={down}
  onpointermove={drag}
  onpointerup={up}
  onpointercancel={() => (from = undefined)}
>
  <div class="image" class:zoomed bind:this={box} role="presentation" tabindex="-1">
    <Picture
      src={media(post.image)}
      alt={post.title}
      waiting={`Fetching from ${source.name}…`}
      draggable="false"
    />
    {#if zoomed}
      <button type="button" class="close" onclick={onzoom}>Close <kbd>Esc</kbd></button>
    {/if}
  </div>
  <h2 title={post.title}>{post.title}</h2>
  {#if more}
    <p class="text all">{post.text}</p>
  {:else}
    {#key post.text}<p class="text" {@attach fit(post.text)}></p>{/key}
  {/if}
  <div class="credit">
    <p title={credit}>
      <a href={post.url} target="_blank" rel="noopener">{source.name}</a>{source.text
        ? `, ${source.text}`
        : ""} · Image: {post.credit}, {post.license}
    </p>
    <span class="copy">
      {#if share}
        <Action label="Share" key="c" run={() => navigator.share({ title: post.title, url: post.url }).catch(() => {})} />
      {:else}
        <Action label="Copy link" key="c" done="Copied" hint run={() => navigator.clipboard.writeText(post.url)} />
      {/if}
    </span>
  </div>
</article>

<style>
  /* pinching zooms the page as the browser does; a vertical swipe anywhere on the post is ours */
  .post {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-2);
    min-height: 0;
    touch-action: pinch-zoom;
  }
  .image {
    display: flex;
    flex: 1;
    min-height: 0;
    cursor: zoom-in;
    user-select: none;
  }
  .more .image {
    flex: 0 0 30%;
  }
  /* zoomed, the picture takes the whole window, over everything */
  .image.zoomed {
    position: fixed;
    inset: 0;
    z-index: 2;
    display: block;
    overflow: auto;
    cursor: grab;
    background: var(--base);
    touch-action: auto;
  }
  .close {
    position: fixed;
    top: var(--space-3);
    right: var(--space-3);
  }
  /* zoomed, the picture is its own size and the box scrolls it */
  .image.zoomed :global(.lsel-picture),
  .image.zoomed :global(img) {
    width: max-content;
    max-width: none;
    height: auto;
  }
  h2 {
    margin: 0;
    margin-top: var(--space-2);
    overflow: hidden;
    font-size: var(--text-md);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* three lines kept whatever the text, so a post's words never move what is under them */
  .text {
    display: -webkit-box;
    cursor: pointer;
    height: 3lh;
    margin: 0;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
  }
  .text:global([data-cut="true"])::after {
    color: var(--subtle);
    content: " … more";
  }
  .text.all {
    display: block;
    flex: 1;
    height: auto;
    min-height: 3lh;
    overflow: auto;
    touch-action: pan-y;
  }
  .credit {
    display: flex;
    gap: var(--space-3);
    align-items: center;
    justify-content: space-between;
  }
  /* the credit gives way, never the button */
  .copy {
    flex: none;
  }
  .credit p {
    min-width: 0;
    margin: 0;
    overflow: hidden;
    color: var(--subtle);
    font-size: var(--text-xs);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
