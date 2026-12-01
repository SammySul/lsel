<!-- One shuffle, a post per screen: dealt from the reader's place, the next posts asked for before they're needed, related ones dug in between. -->
<script lang="ts">
import { Empty, keys, type Resource, resource, Status } from "@sammysul/lsel";
import { untrack } from "svelte";
import { PAGE, SOURCE_NAMES } from "../shared/types.ts";
import { fetchFeed, fetchMore, media } from "./lib/api.ts";
import {
  append,
  type Deck,
  descends,
  EMPTY,
  type Item,
  insert,
  move,
  back as stepBack,
  trail,
} from "./lib/deck.ts";
import { place } from "./lib/prefs.ts";
import PostView from "./PostView.svelte";

let { onreshuffle }: { onreshuffle(): void } = $props();

// posts loaded past the one on screen, and images loaded ahead, so a swipe never waits
const AHEAD = 3;
// how often "more" asks again while the source is still being asked
const POLL = 700;

const start = place.value.shown;
const since = place.value.since;
let deck = $state.raw<Deck>(EMPTY);
const items = $derived(deck.items);
const at = $derived(deck.at);
/** Posts of the shuffle the server has dealt so far, from `start`. */
let dealt = $state(0);
let ended = $state(false);
let asking = $state(start);
let more = $state(false);
let zoomed = $state(false);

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
    const known = new Set([...deck.items, ...fresh].map((i) => i.post.id));
    const next = answer.posts.flatMap((post, i) =>
      known.has(post.id) ? [] : [{ post, before: answer.offset + i }],
    );
    deck = append(deck, [...fresh, ...next]);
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
  place.value.shown = items[deck.reached]?.before ?? start + dealt;
});

$effect(() => {
  for (const { post } of items.slice(at + 1, at + 1 + AHEAD)) new Image().src = media(post.image);
});

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    signal.addEventListener("abort", abort, { once: true });
  });

// a class, not a $state object: that would proxy `from`, and Esc finds a dig by its post's identity
class Dig {
  pending = $state(true);
  error = $state<string | null>(null);
  /** Its branch was closed (Esc stepped back past it): what still arrives is dropped. */
  closed = false;
  readonly from: Item;
  constructor(from: Item) {
    this.from = from;
  }
}

/** The latest dig, which the status line shows. */
let digging = $state.raw<Dig>();
const digs = new Set<Dig>();
// leaving the feed stops every dig
const stop = new AbortController();
$effect(() => () => stop.abort());

/** Asks until the source is done, each answer's new posts put in as they come; the first is gone to. */
async function ask(from: Item): Promise<void> {
  const d = new Dig(from);
  digs.add(d);
  digging = d;
  let found = 0;
  try {
    for (;;) {
      const answer = await fetchMore(stop.signal, from.post.id);
      if (d.closed) return;
      const before = deck.items.length;
      deck = insert(deck, from, answer.posts);
      const added = deck.items.length - before;
      if (found === 0 && added > 0 && items[at] === from) go(1);
      found += added;
      if (answer.error !== undefined) throw new Error(answer.error);
      if (!answer.pending) break;
      await sleep(POLL, stop.signal);
    }
    if (found === 0) throw new Error(`Nothing related from ${SOURCE_NAMES[from.post.source].name}`);
  } catch (e) {
    if (!stop.signal.aborted && !d.closed) d.error = e instanceof Error ? e.message : String(e);
  } finally {
    d.pending = false;
    digs.delete(d);
  }
}

// the latest dig, in the shape the status line reads
const dig: Resource<unknown> = {
  get value() {
    return null;
  },
  get error() {
    return digging?.error ?? null;
  },
  get loading() {
    return digging?.pending ?? false;
  },
  get pending() {
    return digging?.pending ?? false;
  },
  at: null,
  reload: async () => {
    if (digging !== undefined) await ask(digging.from);
  },
};

function digIn(): void {
  const item = items[at];
  if (item === undefined) return;
  // dug before: its related posts are next already
  if (items[at + 1]?.from === item) go(1);
  else if (![...digs].some((d) => d.from === item && !d.closed)) void ask(item);
}

const current = $derived(items[at]);
/** In a rabbit hole: what the post on screen was dug from, and where it is among what was. */
const hole = $derived.by(() => {
  const from = current?.from;
  if (current === undefined || from === undefined) return undefined;
  const siblings = items.filter((i) => i.from === from);
  return {
    from: from.post.title,
    at: siblings.indexOf(current) + 1,
    of: siblings.length,
    path: [...trail(current), current].map((i) => i.post.title).join(" → "),
  };
});
/** The reader just came out of a rabbit hole onto the shuffle again. */
let surfaced = $state(false);
const done = $derived(ended && at === items.length);

function go(step: 1 | -1): void {
  const next = at + step;
  if (next < 0 || next > items.length || (next === items.length && !ended)) return;
  const leaving = step === 1 && items[at]?.from !== undefined && items[next]?.from === undefined;
  show(move(deck, next));
  surfaced = leaving && next < items.length;
}

function show(next: Deck): void {
  // a dig still asking goes on; a finished one's line (or error) is cleared
  if (digging !== undefined && !digging.pending) digging = undefined;
  deck = next;
  more = false;
  zoomed = false;
  surfaced = false;
}

/** h or Esc: the text or zoom closed first, then a step back out of the rabbit hole, closing the branch behind. */
function back(): void {
  if (more || zoomed) {
    more = zoomed = false;
    return;
  }
  const stepped = stepBack(deck);
  if (stepped === undefined) return;
  for (const d of digs) {
    if (d.from === stepped.to || descends(d.from, stepped.to)) d.closed = true;
  }
  if (digging?.closed) digging = undefined;
  show(stepped.deck);
}

const toggleMore = () => {
  more = !more;
  zoomed = false;
};

keys(() => [
  { key: zoomed ? "j" : ["j", "ArrowDown"], label: "Next post", hint: true, run: () => go(1) },
  { key: zoomed ? "k" : ["k", "ArrowUp"], label: "Previous post", run: () => go(-1) },
  ...(current === undefined
    ? []
    : [
        { key: "Enter", label: more ? "Less" : "More", hint: true, run: toggleMore },
        { key: "l", label: "Related posts", hint: true, run: digIn },
        { key: "z", label: zoomed ? "Unzoom" : "Zoom", run: () => (zoomed = !zoomed) },
      ]),
  ...(more || zoomed || current?.from !== undefined
    ? [{ key: ["h", "Escape"], label: "Back", hint: current?.from !== undefined, run: back }]
    : []),
  ...(done ? [{ key: "s", label: "Shuffle again", hint: true, run: onreshuffle }] : []),
]);
</script>

<div class="stage">
  <!-- always one line tall, so going in and out of a hole never moves the post -->
  <p class="band" title={hole?.path}>
    {#if hole !== undefined}
      <button type="button" class="out" onclick={back}>← Back <kbd>h</kbd></button>
      <span>Related to {hole.from} · {hole.at} of {hole.of}</span>
    {:else if surfaced}
      <span class="lsel-appear">Back to the shuffle</span>
    {/if}
  </p>
  {#if current !== undefined}
    {#key current.post.id}
      <PostView
        post={current.post}
        {more}
        {zoomed}
        onswipe={go}
        onzoom={() => (zoomed = !zoomed)}
        onmore={toggleMore}
      />
    {/key}
  {:else if done && start + dealt === 0}
    <Empty>No posts yet: the first fetch is still running. Come back in a few minutes.</Empty>
  {:else if done}
    <Empty>That's every post. New ones arrive each day.</Empty>
    <p><button type="button" onclick={onreshuffle}>Shuffle again <kbd>s</kbd></button></p>
  {/if}
</div>
<!-- a dig's line shows while the reader is in its hole; one left behind goes on quietly -->
{#if digging !== undefined && (digging.error !== null || (digging.pending && (current === digging.from || descends(current, digging.from))))}
  <Status of={dig} waiting={`Asking ${SOURCE_NAMES[digging.from.post.source].name}…`} />
{:else}
  <Status of={feed} waiting="Dealing posts…" />
{/if}
<!-- a touch screen has no keys: the same moves, in four fixed places under the thumb -->
<nav class="controls" aria-label="Post controls">
  <button type="button" disabled={at === 0} onclick={() => go(-1)}>↑ Prev</button>
  <button type="button" disabled={current?.from === undefined && !more && !zoomed} onclick={back}>
    ← Back
  </button>
  <button type="button" disabled={current === undefined} onclick={digIn}>Related</button>
  <button type="button" disabled={at >= items.length || (at === items.length - 1 && !ended)} onclick={() => go(1)}>
    Next ↓
  </button>
</nav>

<style>
  .stage {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  p {
    margin: 0;
  }
  .controls {
    display: none;
  }
  @media (pointer: coarse) {
    .controls {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: var(--space-2);
    }
    /* 48 px: a thumb's target, by Apple's and Material's measure */
    .controls button {
      min-height: 48px;
    }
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
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .out {
    flex: none;
  }
  /* the bar under the thumb has Back already */
  @media (pointer: coarse) {
    .out {
      display: none;
    }
  }
</style>
