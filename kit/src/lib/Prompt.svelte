<!-- The header's shell prompt: while anything waits longer than a moment, it types what is running, then says how long it took. -->
<script lang="ts">
import { activity, DELAY } from "./activity.svelte.ts";
import { reducedMotion } from "./motion.svelte.ts";

// a character typed every this many ms; the "done" line stays this long
const TYPE_MS = 22;
const DONE_MS = 700;

const waiting = $derived(activity.count > 0);
// the newest wait that says what it is; a bare one says it's working
const line = $derived(activity.lines.findLast((l) => l !== "working") ?? "working");

let shown = $state("");
let typed = $state(0);
let since = 0;

$effect(() => {
  if (!waiting) return;
  const start = performance.now();
  const timer = setTimeout(() => {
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

// a new line while waiting replaces the old one
$effect(() => {
  if (waiting && shown !== "" && !shown.startsWith("done")) shown = line;
});

$effect(() => {
  void shown;
  if (reducedMotion() || shown.startsWith("done")) {
    typed = shown.length;
    return;
  }
  typed = 0;
  const timer = setInterval(() => {
    typed++;
    if (typed >= shown.length) clearInterval(timer);
  }, TYPE_MS);
  return () => clearInterval(timer);
});
</script>

<!-- the status lines say it in words; this is the machine's voice, so screen readers skip it -->
<!-- drawn afresh at each character: the cursor is a new element each time, not one sliding along, which would be a layout shift -->
<span class="lsel-prompt" aria-hidden="true"
  >{#key typed}{#if shown !== ""}$ <b>{shown.slice(0, typed)}</b>{#if waiting}<span class="cursor"></span>{/if}{/if}{/key}</span
>

<style>
  .lsel-prompt {
    min-width: 0;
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
  .cursor {
    display: inline-block;
    width: 0.6em;
    height: 1lh;
    margin-left: 0.3em;
    vertical-align: bottom;
    background: var(--accent);
    animation: lsel-blink 1s steps(1) infinite;
  }
  @keyframes lsel-blink {
    50% {
      opacity: 0;
    }
  }
</style>
