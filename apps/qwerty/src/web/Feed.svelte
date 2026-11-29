<!-- One shuffle, a post per screen: dealt from the reader's place, the next posts asked for before they're needed. -->
<script lang="ts">
import { Empty, keys, resource, Status } from "@sammysul/lsel";
import { untrack } from "svelte";
import { PAGE, type Post } from "../shared/types.ts";
import { fetchFeed, media } from "./lib/api.ts";
import { place } from "./lib/prefs.ts";
import PostView from "./PostView.svelte";

let { onreshuffle }: { onreshuffle(): void } = $props();

// posts loaded past the one on screen, and images loaded ahead, so a swipe never waits
const AHEAD = 3;

interface Item {
  post: Post;
  /** Posts of the shuffle before it: what `shown` becomes once the reader gets here. */
  before: number;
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

const current = $derived(items[at]);
const done = $derived(ended && at === items.length);

function go(step: 1 | -1): void {
  const next = at + step;
  if (next < 0 || next > items.length || (next === items.length && !ended)) return;
  at = next;
  reached = Math.max(reached, at);
  more = false;
  zoomed = false;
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
        { key: "z", label: zoomed ? "Unzoom" : "Zoom", run: () => (zoomed = !zoomed) },
      ]),
  ...(more || zoomed ? [{ key: "Escape", label: "Back", run: () => (more = zoomed = false) }] : []),
  ...(done ? [{ key: "s", label: "Shuffle again", hint: true, run: onreshuffle }] : []),
]);
</script>

<div class="stage">
  {#if current !== undefined}
    {#key current.post.id}
      <PostView
        post={current.post}
        {more}
        {zoomed}
        onswipe={go}
        ontap={() => (zoomed ? (zoomed = false) : toggleMore())}
      />
    {/key}
  {:else if done && start + dealt === 0}
    <Empty>No posts yet: the first fetch is still running. Come back in a few minutes.</Empty>
  {:else if done}
    <Empty>That's every post. New ones arrive each day.</Empty>
    <p><button type="button" onclick={onreshuffle}>Shuffle again <kbd>s</kbd></button></p>
  {/if}
</div>
<Status of={feed} waiting="Dealing posts…" />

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
</style>
