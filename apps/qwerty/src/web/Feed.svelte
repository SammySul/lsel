<!-- One shuffle, a post per screen: dealt from the reader's place, the next posts asked for before they're needed, related ones dug in between. -->
<script lang="ts">
import { Empty, keys, type Resource, resource, Status } from "@sammysul/lsel";
import { untrack } from "svelte";
import { PAGE, type Post, SOURCE_NAMES } from "../shared/types.ts";
import { fetchFeed, fetchMore, media } from "./lib/api.ts";
import { place } from "./lib/prefs.ts";
import PostView from "./PostView.svelte";

let { onreshuffle }: { onreshuffle(): void } = $props();

// posts loaded past the one on screen, and images loaded ahead, so a swipe never waits
const AHEAD = 3;
// how often "more" asks again while the source is still being asked
const POLL = 700;
// the trail's last steps shown; older ones are an ellipsis
const TRAIL = 3;

interface Item {
  post: Post;
  /** Posts of the shuffle before it: what `shown` becomes once the reader gets here. */
  before: number;
  /** The post it was dug from: its step back along the trail. */
  from?: Item;
}

const descends = (item: Item | undefined, from: Item): boolean =>
  item?.from !== undefined && (item.from === from || descends(item.from, from));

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
/** The latest post whose related posts were asked for. */
let digging = $state.raw<Dig>();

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

$effect(() => {
  for (const { post } of items.slice(at + 1, at + 1 + AHEAD)) new Image().src = media(post.image);
});

/** Puts `posts` after `from` and what was dug from it before; those already passed are left out. */
function insert(from: Item, posts: readonly Post[]): number {
  const i = items.indexOf(from);
  if (i < 0) return 0;
  let end = i + 1;
  while (descends(items[end], from)) end++;
  const passed = new Set(items.slice(0, end).map((item) => item.post.id));
  const dug = posts
    .filter((post) => !passed.has(post.id))
    .map((post) => ({ post, before: from.before, from }));
  if (dug.length === 0) return 0;
  items = [...items.slice(0, end), ...dug, ...items.slice(end)];
  if (reached >= end) reached += dug.length;
  if (at >= end) at += dug.length;
  return dug.length;
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    signal.addEventListener("abort", abort, { once: true });
  });

interface Dig {
  readonly from: Item;
  pending: boolean;
  error: string | null;
}

// every dig runs to its end, even once the reader digs deeper; leaving the feed stops them
const stop = new AbortController();
$effect(() => () => stop.abort());

/** Asks until the source is done, each answer's new posts put in as they come; the first is gone to. */
async function ask(from: Item): Promise<void> {
  const d: Dig = $state({ from, pending: true, error: null });
  digging = d;
  let found = 0;
  try {
    for (;;) {
      const answer = await fetchMore(stop.signal, from.post.id);
      const added = insert(from, answer.posts);
      if (found === 0 && added > 0 && items[at] === from) go(1);
      found += added;
      if (answer.error !== undefined) throw new Error(answer.error);
      if (!answer.pending) break;
      await sleep(POLL, stop.signal);
    }
    if (found === 0) throw new Error(`Nothing related from ${SOURCE_NAMES[from.post.source].name}`);
  } catch (e) {
    if (!stop.signal.aborted) d.error = e instanceof Error ? e.message : String(e);
  } finally {
    d.pending = false;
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
  else if (digging?.from !== item || !digging.pending) void ask(item);
}

const current = $derived(items[at]);
const trail = $derived.by(() => {
  const steps: string[] = [];
  for (let from = current?.from; from !== undefined; from = from.from)
    steps.unshift(from.post.title);
  return steps.length > TRAIL ? ["…", ...steps.slice(-TRAIL)] : steps;
});
const done = $derived(ended && at === items.length);

function go(step: 1 | -1): void {
  const next = at + step;
  if (next < 0 || next > items.length || (next === items.length && !ended)) return;
  show(next);
}

function show(index: number): void {
  // a dig still asking goes on; a finished one's line (or error) is cleared
  if (digging !== undefined && !digging.pending) digging = undefined;
  at = index;
  reached = Math.max(reached, at);
  more = false;
  zoomed = false;
}

/** Esc: the text or zoom closed first, then a step back along the trail. */
function back(): void {
  if (more || zoomed) more = zoomed = false;
  else if (current?.from !== undefined) show(items.indexOf(current.from));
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
        {
          key: "Enter",
          label: more ? "Related" : "More",
          hint: true,
          run: () => (more ? digIn() : toggleMore()),
        },
        { key: "z", label: zoomed ? "Unzoom" : "Zoom", run: () => (zoomed = !zoomed) },
      ]),
  ...(more || zoomed || current?.from !== undefined
    ? [{ key: "Escape", label: "Back", hint: current?.from !== undefined, run: back }]
    : []),
  ...(done ? [{ key: "s", label: "Shuffle again", hint: true, run: onreshuffle }] : []),
]);
</script>

<div class="stage">
  {#if trail.length > 0}
    <p class="trail" title={trail.join(" → ")}>{trail.join(" → ")} →</p>
  {/if}
  {#if current !== undefined}
    {#key current.post.id}
      <PostView
        post={current.post}
        {more}
        {zoomed}
        onswipe={go}
        ontap={() => (zoomed ? (zoomed = false) : more ? digIn() : toggleMore())}
      />
    {/key}
  {:else if done && start + dealt === 0}
    <Empty>No posts yet: the first fetch is still running. Come back in a few minutes.</Empty>
  {:else if done}
    <Empty>That's every post. New ones arrive each day.</Empty>
    <p><button type="button" onclick={onreshuffle}>Shuffle again <kbd>s</kbd></button></p>
  {/if}
</div>
{#if digging !== undefined && (digging.pending || digging.error !== null)}
  <Status of={dig} waiting={`Asking ${SOURCE_NAMES[digging.from.post.source].name}…`} />
{:else}
  <Status of={feed} waiting="Dealing posts…" />
{/if}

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
  .trail {
    overflow: hidden;
    color: var(--subtle);
    font-size: var(--text-xs);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
