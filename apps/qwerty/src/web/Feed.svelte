<!-- One shuffle, a post per screen, the next posts asked for before they're needed; a post's related ones open in a sheet and over the feed, which stays put. -->
<script lang="ts">
import { Empty, keys, resource, Status } from "@sammysul/lsel";
import { untrack } from "svelte";
import { PAGE, type Post } from "../shared/types.ts";
import { fetchFeed, media } from "./lib/api.ts";
import { place } from "./lib/prefs.ts";
import { type Related, relatedOf } from "./lib/related.svelte.ts";
import PostView from "./PostView.svelte";
import Sheet from "./Sheet.svelte";

let { onreshuffle }: { onreshuffle(): void } = $props();

// posts loaded past the one on screen, and images loaded ahead, so the next post never waits
const AHEAD = 3;

interface Item {
  post: Post;
  /** Posts of the shuffle before it: what `shown` becomes once the reader gets here. */
  before: number;
}

/** A related post opened over the feed: which of its siblings, and the post they relate to. */
interface Opened {
  related: Related;
  at: number;
}

const start = place.value.shown;
const since = place.value.since;
let items = $state.raw<Item[]>([]);
/** Posts of the shuffle the server has dealt so far, from `start`. */
let dealt = $state(0);
let ended = $state(false);
let at = $state(0);
let reached = $state(0);
let asking = $state(start);
let more = $state(false);
let zoomed = $state(false);
/** The open sheet of related posts, and which of them a key would open. */
let sheet = $state.raw<{ related: Related; selected: number }>();
/** Related posts opened over the feed, the last on screen; Back closes them one at a time. */
let opened = $state.raw<Opened[]>([]);

// leaving the feed stops every asking
const stop = new AbortController();
$effect(() => () => stop.abort());
const relatedFor = relatedOf(stop.signal);

const feed = resource(async (signal) => {
  const offset = asking;
  const answer = await fetchFeed(
    signal,
    place.value.seed,
    offset,
    offset === start ? since : undefined,
  );
  return { offset, ...answer };
});

let appended = -1;
$effect(() => {
  const answer = feed.value;
  if (answer === undefined || answer.offset <= appended) return;
  appended = answer.offset;
  untrack(() => {
    const first = answer.offset === start;
    const fresh = first ? answer.fresh.map((post) => ({ post, before: start })) : [];
    const known = new Set([...items, ...fresh].map((i) => i.post.id));
    const next = answer.posts.flatMap((post, i) =>
      known.has(post.id) ? [] : [{ post, before: answer.offset + i }],
    );
    items = [...items, ...fresh, ...next];
    dealt += answer.posts.length;
    if (answer.posts.length < PAGE) ended = true;
    if (first) place.value.since = answer.now;
  });
});

$effect(() => {
  if (!ended && items.length - at <= AHEAD) asking = start + dealt;
});

// going back doesn't move the place: a reload opens on the furthest post reached
$effect(() => {
  place.value.shown = items[reached]?.before ?? start + dealt;
});

const top = $derived(opened.at(-1));
/** The post on screen: an opened related one over the feed, or the feed's own. */
const current = $derived(top === undefined ? items[at]?.post : top.related.posts[top.at]);
/** What a step forward or back walks through: the opened post's siblings, or the feed. */
const ahead = $derived(
  top === undefined
    ? items.slice(at + 1, at + 1 + AHEAD).map((i) => i.post)
    : top.related.posts.slice(top.at + 1, top.at + 1 + AHEAD),
);
const done = $derived(top === undefined && ended && at === items.length);

$effect(() => {
  for (const post of ahead) new Image().src = media(post.image);
});

function settle(): void {
  more = false;
  zoomed = false;
}

/** j or k: the next card in an open sheet, the next sibling of an opened post, or the feed's next post. */
function go(step: 1 | -1): void {
  if (sheet !== undefined) {
    const last = sheet.related.posts.length - 1;
    sheet = { ...sheet, selected: Math.max(0, Math.min(last, sheet.selected + step)) };
    return;
  }
  if (top !== undefined) {
    const next = top.at + step;
    if (next < 0 || next >= top.related.posts.length) return;
    opened = [...opened.slice(0, -1), { ...top, at: next }];
    settle();
    return;
  }
  const next = at + step;
  if (next < 0 || next > items.length || (next === items.length && !ended)) return;
  at = next;
  reached = Math.max(reached, at);
  settle();
}

/** l: the related posts of the post on screen. */
function openSheet(): void {
  if (current === undefined) return;
  sheet = { related: relatedFor(current), selected: 0 };
  settle();
}

/** A card picked: it opens over the feed, its siblings a j or k away. */
function pick(i: number): void {
  if (sheet === undefined || sheet.related.posts[i] === undefined) return;
  opened = [...opened, { related: sheet.related, at: i }];
  sheet = undefined;
  settle();
}

/** h or Esc: the text or zoom closes first, then the sheet, then the related post opened last. */
function back(): void {
  if (more || zoomed) settle();
  else if (sheet !== undefined) sheet = undefined;
  else if (opened.length > 0) opened = opened.slice(0, -1);
}

const toggleMore = () => {
  more = !more;
  zoomed = false;
};

const canBack = $derived(more || zoomed || sheet !== undefined || opened.length > 0);
const canNext = $derived(
  sheet !== undefined
    ? sheet.selected < sheet.related.posts.length - 1
    : top !== undefined
      ? top.at < top.related.posts.length - 1
      : at < items.length && (at < items.length - 1 || ended),
);
const canPrev = $derived(sheet !== undefined ? sheet.selected > 0 : (top?.at ?? at) > 0);

keys(() => [
  { key: zoomed ? "j" : ["j", "ArrowDown"], label: "Next", hint: true, run: () => go(1) },
  { key: zoomed ? "k" : ["k", "ArrowUp"], label: "Previous", run: () => go(-1) },
  ...(current === undefined
    ? []
    : [
        sheet !== undefined
          ? { key: "Enter", label: "Open", hint: true, run: () => pick(sheet?.selected ?? 0) }
          : { key: "Enter", label: more ? "Less" : "More", hint: true, run: toggleMore },
        { key: "l", label: "Related", hint: true, run: openSheet },
        { key: "z", label: zoomed ? "Unzoom" : "Zoom", run: () => (zoomed = !zoomed) },
      ]),
  ...(canBack ? [{ key: ["h", "Escape"], label: "Back", hint: opened.length > 0, run: back }] : []),
  ...(done ? [{ key: "s", label: "Shuffle again", hint: true, run: onreshuffle }] : []),
]);
</script>

<div class="stage">
  <!-- always one line tall, so opening a related post never moves the post below it -->
  <p class="band">
    {#if top !== undefined}
      <button type="button" class="out" onclick={back}>← {top.related.of.title} <kbd>h</kbd></button>
      <span>related {top.at + 1} of {top.related.posts.length}</span>
    {/if}
  </p>
  {#if current !== undefined}
    {#key current.id}
      <PostView
        post={current}
        {more}
        {zoomed}
        onzoom={() => (zoomed = !zoomed)}
      />
    {/key}
  {:else if done && start + dealt === 0}
    <Empty>No posts yet: the first fetch is still running. Come back in a few minutes.</Empty>
  {:else if done}
    <Empty>That's every post. New ones arrive each day.</Empty>
    <p><button type="button" onclick={onreshuffle}>Shuffle again <kbd>s</kbd></button></p>
  {/if}
  {#if sheet !== undefined}
    <Sheet related={sheet.related} selected={sheet.selected} onpick={pick} onclose={back} />
  {/if}
</div>
<Status of={feed} waiting="Dealing posts…" />
<!-- a touch screen has no keys: the same moves, in five fixed places under the thumb -->
<nav class="controls" aria-label="Post controls">
  <button type="button" disabled={!canPrev} onclick={() => go(-1)}>Prev</button>
  <button type="button" disabled={!canBack} onclick={back}>Back</button>
  <button type="button" disabled={current === undefined || sheet !== undefined} onclick={toggleMore}
    >{more ? "Less" : "More"}</button
  >
  <button type="button" disabled={current === undefined || sheet !== undefined} onclick={openSheet}>Related</button>
  <button type="button" disabled={!canNext} onclick={() => go(1)}>Next</button>
</nav>

<style>
  .stage {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  p {
    margin: 0;
  }
  .band {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    min-height: var(--control-height);
    overflow: hidden;
    color: var(--subtle);
    white-space: nowrap;
  }
  .band span {
    flex: none;
  }
  .out {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .controls {
    display: none;
  }
  @media (pointer: coarse) {
    .controls {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: var(--space-2);
    }
    /* 48 px: a thumb's target, by Apple's and Material's measure; no side padding, so five labels fit a phone's row */
    .controls button {
      min-height: 48px;
      padding-inline: 0;
    }
    /* the bar under the thumb has Back already */
    .out {
      display: none;
    }
  }
</style>
