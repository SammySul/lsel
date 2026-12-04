<!-- Draws the floor, the map or a botnet as a screen of text that fills its box. -->
<script lang="ts">
import { reducedMotion } from "@sammysul/lsel";
import { untrack } from "svelte";
import { OWNER_NAMES } from "../../content/factions.ts";
import { mapOf, type NodeId, nodeOf } from "../../sim/map.ts";
import { ownedNodes, ownerOf } from "../../sim/rules.ts";
import type { Game } from "../game.svelte.ts";
import { drawFloor } from "../scene/floor.ts";
import { activityOf, describeScene } from "../scene/frame.ts";
import { drawMap } from "../scene/netmap.ts";
import { describeOps, drawOps } from "../scene/ops.ts";
import { screen } from "../scene/screen.ts";

const FRAME_MS = 1000 / 8;
// the probe is this many characters, so one character's width is read to a fraction of a pixel
const PROBE = 40;

let {
  game,
  view,
  selected,
  botnet,
}: { game: Game; view: "floor" | "map" | "botnets"; selected: NodeId; botnet: number } = $props();

let box: HTMLDivElement | undefined = $state();
let pre: HTMLPreElement | undefined = $state();
let probe: HTMLSpanElement | undefined = $state();
let size = $state.raw({ cols: 0, rows: 0 });

// plain values, so the draw effect reruns only when what is shown changes
const still = $derived(reducedMotion());
const label = $derived.by(() => {
  if (view === "floor") return describeScene(game.snapshot);
  if (view === "botnets") return describeOps(game.snapshot, botnet);
  const node = nodeOf(mapOf(game.snapshot.seed), selected);
  const owner = OWNER_NAMES[ownerOf(game.snapshot, selected)].toLowerCase();
  const traced = game.snapshot.revealed.length;
  return `The node map: ${traced} ${traced === 1 ? "node" : "nodes"} traced, ${ownedNodes(game.snapshot).length} yours. Selected: ${node.name}, ${owner}.`;
});

$effect(() => {
  if (box === undefined || probe === undefined) return;
  const measured = probe;
  const observer = new ResizeObserver(([entry]) => {
    if (entry === undefined) return;
    const char = measured.getBoundingClientRect();
    if (char.width === 0 || char.height === 0) return;
    const { width, height } = entry.contentRect;
    const next = {
      cols: Math.floor(width / (char.width / PROBE)),
      rows: Math.floor(height / char.height),
    };
    if (next.cols !== size.cols || next.rows !== size.rows) size = next;
  });
  observer.observe(box);
  return () => observer.disconnect();
});

$effect(() => {
  if (pre === undefined || size.cols === 0 || size.rows === 0) return;
  const { cols, rows } = size;
  const lines = Array.from({ length: rows }, () => document.createElement("div"));
  pre.replaceChildren(...lines);
  const drawn: string[] = [];
  const shown = view;
  const picked = botnet;
  const draw = (timeMs: number) => {
    const text = screen(cols, rows);
    const { state, sinceTickMs } = game.frame();
    // `selected` is read when a frame is drawn, so moving the selection needs no new screen
    if (shown === "map") drawMap(text, { state, selected, timeMs, still });
    else if (shown === "botnets") drawOps(text, { state, botnet: picked, timeMs, still });
    else drawFloor(text, { state, activity: activityOf(state, sinceTickMs), timeMs, still });
    text.runs().forEach((runs, y) => {
      // a line is rewritten only when it changed
      const key = runs.map((run) => `${run.tone}:${run.text}`).join("|");
      const line = lines[y];
      if (line === undefined || drawn[y] === key) return;
      drawn[y] = key;
      line.replaceChildren(
        ...runs.map((run) => {
          const span = document.createElement("span");
          span.className = run.tone;
          span.textContent = run.text;
          return span;
        }),
      );
    });
  };
  if (still) {
    // a still frame is redrawn only when what it shows changes
    void label;
    untrack(() => draw(0));
    return;
  }
  untrack(() => draw(performance.now()));
  let last = performance.now();
  let request = requestAnimationFrame(function loop(now) {
    if (now - last >= FRAME_MS) {
      last = now;
      draw(now);
    }
    request = requestAnimationFrame(loop);
  });
  return () => cancelAnimationFrame(request);
});
</script>

<div class="scene" bind:this={box} role="img" aria-label={label}>
  <span class="probe" bind:this={probe} aria-hidden="true">{"0".repeat(PROBE)}</span>
  <pre bind:this={pre} aria-hidden="true"></pre>
</div>

<style>
  .scene {
    position: relative;
    overflow: hidden;
    min-height: 0;
    padding: var(--space-3);
    container-type: inline-size;
  }
  /* box-drawing characters meet from line to line at the font's own height */
  pre,
  .probe {
    position: absolute;
    top: var(--space-3);
    left: var(--space-3);
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    line-height: 1.17;
    white-space: pre;
    user-select: none;
  }
  .probe {
    visibility: hidden;
  }
  pre :global(div) {
    height: 1.17em;
  }
  /* a box too narrow for the plan with its levels at the body's size, a phone's strip above all, gets smaller letters */
  @container (max-width: 640px) {
    pre,
    .probe {
      font-size: var(--text-xs);
    }
  }
  pre :global(.dim) {
    color: var(--muted);
  }
  pre :global(.sub) {
    color: var(--subtle);
  }
  pre :global(.text) {
    color: var(--text);
  }
  pre :global(.accent) {
    color: var(--accent);
  }
  pre :global(.green) {
    color: var(--term-2);
  }
  pre :global(.yellow) {
    color: var(--term-3);
  }
  pre :global(.blue) {
    color: var(--term-4);
  }
  pre :global(.magenta) {
    color: var(--term-5);
  }
  pre :global(.cyan) {
    color: var(--term-6);
  }
</style>
