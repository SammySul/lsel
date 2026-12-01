<!-- The header's shell prompt: it greets once a visit, and while anything waits longer than a moment it types what is running, then says how long it took. -->
<script lang="ts">
import { onMount } from "svelte";
import { activity, DELAY } from "./activity.svelte.ts";
import { reducedMotion } from "./motion.svelte.ts";

// a character typed every this many ms; the "done" line stays this long
const TYPE_MS = 22;
const DONE_MS = 700;
// the show's first line, typed once a visit as the app opens, by hand's pace, then left a moment
const GREETING = "hello, friend.";
const GREET_TYPE_MS = 60;
const GREET_STAYS_MS = 1800;
const GREETED = "lsel:greeted";

const waiting = $derived(activity.count > 0);
// the newest wait that says what it is; a bare one says it's working
const line = $derived(activity.lines.findLast((l) => l !== "working") ?? "working");

let shown = $state("");
let typed = $state(0);
let since = 0;
let greeting = $state(false);

onMount(() => {
  // without storage it would greet on every load, so it doesn't greet at all
  try {
    if (sessionStorage.getItem(GREETED) !== null) return;
    sessionStorage.setItem(GREETED, "1");
  } catch {
    return;
  }
  greeting = true;
  shown = GREETING;
  const timer = setTimeout(
    () => {
      if (!greeting) return;
      greeting = false;
      shown = "";
    },
    GREETING.length * GREET_TYPE_MS + GREET_STAYS_MS,
  );
  return () => clearTimeout(timer);
});

$effect(() => {
  if (!waiting) return;
  const start = performance.now();
  const timer = setTimeout(() => {
    // a wait that shows takes the line from the greeting
    greeting = false;
    since = start;
    shown = line;
  }, DELAY);
  return () => {
    clearTimeout(timer);
    // only a wait that was shown reports its time
    if (since !== start) return;
    shown = `done ${((performance.now() - start) / 1000).toFixed(1)}s`;
    typed = shown.length;
    setTimeout(() => {
      if (!activity.count) shown = "";
    }, DONE_MS);
  };
});

// a new line while a shown wait goes on replaces the old one; the greeting gives way only through the delay above
$effect(() => {
  if (waiting && !greeting && shown !== "" && !shown.startsWith("done")) shown = line;
});

$effect(() => {
  void shown;
  if (reducedMotion() || shown.startsWith("done")) {
    typed = shown.length;
    return;
  }
  typed = 0;
  const timer = setInterval(
    () => {
      typed++;
      if (typed >= shown.length) clearInterval(timer);
    },
    greeting ? GREET_TYPE_MS : TYPE_MS,
  );
  return () => clearInterval(timer);
});
</script>

<!-- the status lines say it in words; this is the machine's voice, so screen readers skip it -->
<!-- drawn afresh at each character: the cursor is a new element each time, not one sliding along, which would be a layout shift -->
<span class="lsel-prompt" aria-hidden="true"
  >{#key typed}{#if shown !== ""}$ <b>{shown.slice(0, typed)}</b>{#if waiting || greeting}<span class="lsel-cursor"></span>{/if}{/if}{/key}</span
>

<style>
  /* room for the greeting and a short command, always held, even empty: where the name leaves less, it takes the line
     under the name instead, from the start, never the moment it speaks */
  .lsel-prompt {
    flex: 1 1 20ch;
    min-width: min(20ch, 100%);
    min-height: 1lh;
    overflow: hidden;
    color: var(--subtle);
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  b {
    color: var(--text);
    font-weight: normal;
  }
  .lsel-cursor {
    margin-left: 0.3em;
  }
</style>
