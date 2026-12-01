<!-- An image that, when it keeps the reader waiting, types its transfer out as a terminal log in its own box, fills a bar with the real bytes, scans in behind a red line, and says in place what failed. -->
<script lang="ts">
import type { HTMLImgAttributes } from "svelte/elements";
import { DELAY } from "./activity.svelte.ts";
import { count } from "./format.ts";
import { reducedMotion } from "./motion.svelte.ts";
import { typing } from "./typing.ts";

interface Props extends Omit<HTMLImgAttributes, "src" | "alt"> {
  src: string;
  alt: string;
  /** How the image fills the box. */
  fit?: "contain" | "cover";
}

let { src, alt, fit = "contain", loading, ...rest }: Props = $props();

// blocks in the transfer's bar, drawn one at a time this many ms apart, however fast the bytes come
const BAR = 16;
const BLOCK_MS = 18;
// a box narrower than this has room for the bar alone (a thumbnail), not the lines above it
const COMPACT = 256;
// each line of the log types within this long, however long the address
const LINE_MS = 250;
// a picture that is in waits at most this long for its log to finish: the log never holds the picture back
const GRACE_MS = 250;

let box: HTMLElement | undefined = $state();
let img: HTMLImageElement | undefined = $state();
let url = $state<string>();
let phase = $state<"waiting" | "shown" | "failed">("waiting");
/** The wait lasted long enough to show: the log is up, and the picture scans in. */
let slow = $state(false);
let status = $state<string>();
let total = $state<number>();
let got = $state(0);
let failure = $state("");
let tries = $state(0);
/** The image decoded; it shows once the bar has caught up, if a bar was up. */
let loaded = $state(false);
/** A thumbnail: the bar only. */
let compact = $state(false);
/** The log's lines typed so far: the fetch, then the answer. */
let fetchTyped = $state(false);
let statusTyped = $state(false);
/** Blocks drawn, stepping toward the bytes received. */
let drawn = $state(0);

/** What the log calls the picture: a proxied one by its source's address, without the scheme. */
const named = $derived.by(() => {
  const inner = new URL(src, location.href).searchParams.get("url") ?? src;
  return inner.replace(/^https?:\/\//, "");
});
const kb = (n: number) => `${count(Math.round(n / 1024))} KB`;
// a picture of unknown size fills its bar when it is all in
const filled = $derived(
  url !== undefined ? BAR : total ? Math.min(BAR, Math.floor((got / total) * BAR)) : 0,
);
const barUp = $derived(slow && (compact || statusTyped));

async function fetchInto(signal: AbortSignal): Promise<void> {
  const res = await fetch(src, { signal });
  if (!res.ok) {
    // the app's own proxy says why in plain text; anything longer is a page, not a reason
    const said = (await res.text().catch(() => "")).trim();
    throw new Error(said && said.length < 120 ? said : `HTTP ${res.status}`);
  }
  const type = res.headers.get("Content-Type") ?? "";
  const length = Number(res.headers.get("Content-Length"));
  total = length > 0 ? length : undefined;
  status = `${res.status} ${type || "image"}${total ? `, ${kb(total)}` : ""}`;
  const chunks: BlobPart[] = [];
  const reader = res.body?.getReader();
  if (reader === undefined) {
    chunks.push(await res.arrayBuffer());
  } else {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.byteLength;
    }
  }
  url = URL.createObjectURL(new Blob(chunks, { type }));
}

$effect(() => {
  // a new src, or a retry, starts over
  void src;
  void tries;
  const controller = new AbortController();
  phase = "waiting";
  slow = false;
  status = undefined;
  total = undefined;
  got = 0;
  url = undefined;
  loaded = false;
  scanned = false;
  fetchTyped = false;
  statusTyped = false;
  drawn = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const start = () => {
    // measured now, so a failure that comes before the wait has passed fits its box too
    compact = (box?.clientWidth ?? 0) < COMPACT;
    // the wait counts from the fetch, and a picture already in never turns slow: it would scan in again
    timer = setTimeout(() => {
      if (phase === "waiting") slow = true;
    }, DELAY);
    fetchInto(controller.signal).catch((e: unknown) => {
      if (controller.signal.aborted) return;
      failure = e instanceof Error ? e.message : String(e);
      phase = "failed";
    });
  };
  // a lazy picture waits until it is nearly on screen
  let observer: IntersectionObserver | undefined;
  if (loading === "lazy" && box !== undefined) {
    const target = box;
    observer = new IntersectionObserver(
      (seen) => {
        if (!seen.some((s) => s.isIntersecting)) return;
        observer?.disconnect();
        start();
      },
      { rootMargin: "200px" },
    );
    observer.observe(target);
  } else {
    start();
  }
  return () => {
    clearTimeout(timer);
    observer?.disconnect();
    controller.abort();
  };
});

// the blob lives as long as the picture shows it
$effect(() => {
  const shown = url;
  return () => {
    if (shown !== undefined) URL.revokeObjectURL(shown);
  };
});

// the bar steps a block at a time toward what has arrived
$effect(() => {
  if (!barUp || drawn >= filled) return;
  if (reducedMotion()) {
    drawn = filled;
    return;
  }
  const timer = setTimeout(() => drawn++, BLOCK_MS);
  return () => clearTimeout(timer);
});

// a decoded picture lets its log finish, briefly; then it shows whatever the log has reached
$effect(() => {
  if (!loaded || phase !== "waiting") return;
  if (!slow || (barUp && drawn >= BAR)) {
    phase = "shown";
    return;
  }
  const timer = setTimeout(() => (phase = "shown"), GRACE_MS);
  return () => clearTimeout(timer);
});

/** Where the picture is drawn in its box (contain letterboxes it), so the scan sweeps the picture, not the box. */
let drawnAt = $state<{ top: number; left: number; width: number; height: number }>();
/** The scan has run: its line, sized for the window it was measured in, is gone. */
let scanned = $state(false);
function measure(img: HTMLImageElement): void {
  // the drawn picture's box: contain scales it to fit, centered; cover fills
  const box = { w: img.clientWidth, h: img.clientHeight };
  const scale = fit === "cover" ? 1 : Math.min(box.w / img.naturalWidth, box.h / img.naturalHeight);
  const width = fit === "cover" ? box.w : img.naturalWidth * scale;
  const height = fit === "cover" ? box.h : img.naturalHeight * scale;
  // in percent of the box, so a window resized mid-scan resizes the line with it
  drawnAt = {
    top: ((box.h - height) / 2 / box.h) * 100,
    left: ((box.w - width) / 2 / box.w) * 100,
    width: (width / box.w) * 100,
    height: (height / box.h) * 100,
  };
}

const scan = $derived(phase === "shown" && slow && !reducedMotion());
</script>

<span class="lsel-picture" class:shown={phase === "shown"} bind:this={box}>
  {#if url !== undefined}
    <img
      {...rest}
      src={url}
      {alt}
      class:scan
      style:object-fit={fit}
      style:--top="{drawnAt?.top ?? 0}%"
      bind:this={img}
      onload={() => {
        if (img) measure(img);
        loaded = true;
      }}
      onerror={() => {
        failure = "not an image";
        phase = "failed";
      }}
    />
  {/if}
  {#if scan && !scanned && drawnAt !== undefined}
    <span
      class="sweep"
      aria-hidden="true"
      style:top="{drawnAt.top}%"
      style:left="{drawnAt.left}%"
      style:width="{drawnAt.width}%"
      style:height="{drawnAt.height}%"
      ><span class="scanline" onanimationend={() => (scanned = true)}></span></span
    >
  {/if}
  {#if phase === "waiting" && slow}
    <!-- typed a line at a time; the cursor rides the end of the line being written -->
    <span class="log" class:compact role="status" aria-label="Fetching {alt || 'the picture'}">
      {#if !compact}
        <span class="line" class:lsel-at={!fetchTyped || status === undefined} {@attach typing(`$ fetch ${named}`, () => (fetchTyped = true), LINE_MS)}
        ></span>
        {#if fetchTyped && status !== undefined}
          <span
            class="line ok"
            class:lsel-at={!statusTyped}
            {@attach typing(`  ${status}`, () => (statusTyped = true), LINE_MS)}
          ></span>
        {/if}
      {/if}
      {#if barUp}
        <!-- a thumbnail has room for the bar alone -->
        <span class="line lsel-at"
          >{compact ? "" : "  "}<span class="bar">{"█".repeat(drawn)}{"░".repeat(BAR - drawn)}</span
          >{compact ? "" : ` ${kb(got)}`}</span
        >
      {/if}
    </span>
  {:else if phase === "failed"}
    <span class="log" class:compact role="alert">
      {#if !compact}
        <span class="line">$ fetch {named}</span>
        <span class="line error" {@attach typing(`  failed: ${failure}`, undefined, LINE_MS)}></span>
      {/if}
      <button type="button" onclick={() => tries++}>Try again</button>
    </span>
  {/if}
</span>

<style>
  /* fills what it's given, so a picture arriving moves nothing around it */
  .lsel-picture {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    container-type: inline-size;
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    visibility: hidden;
  }
  .shown img {
    visibility: visible;
  }
  /* the transfer, as a shell would print it: top left, in the machine's face */
  .log {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    align-items: start;
    padding: var(--space-3);
    overflow: hidden;
    color: var(--subtle);
    font-family: var(--font-mono);
    font-size: var(--text-xs);
  }
  /* a long address wraps as a terminal wraps it, so the cursor riding its end stays in view */
  .line {
    max-width: 100%;
    white-space: pre-wrap;
    word-break: break-all;
  }
  .ok {
    color: var(--text);
  }
  .bar {
    color: var(--accent);
  }
  .error {
    color: var(--error);
  }
  /* a thumbnail has room for the bar alone, centered; an avatar for nothing */
  .compact {
    align-items: center;
    justify-content: center;
  }
  @container (max-width: 6rem) {
    .log {
      display: none;
    }
  }
  /* a late picture scans in top to bottom behind a red line */
  .scan {
    animation: lsel-scan var(--motion-slow) linear both;
  }
  /* the line moves by transform, which shifts no layout; clipped, so it never adds to a scroll */
  .sweep {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }
  .scanline {
    position: absolute;
    inset: 0;
    border-top: 2px solid var(--accent);
    animation: lsel-scanline var(--motion-slow) linear both;
  }
  /* from the picture's own top edge, not the box's; global names, like the glitch's, so a test can tell them */
  @keyframes -global-lsel-scan {
    from {
      clip-path: inset(0 0 calc(100% - var(--top)) 0);
    }
    to {
      clip-path: inset(0);
    }
  }
  @keyframes -global-lsel-scanline {
    from {
      transform: translateY(0);
    }
    to {
      transform: translateY(100%);
      opacity: 0;
    }
  }
</style>
