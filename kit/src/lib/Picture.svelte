<!-- An image that, when it keeps the reader waiting, shows its transfer as a terminal log in its own box, scans in behind a red line, and says in place what failed. -->
<script lang="ts">
import type { HTMLImgAttributes } from "svelte/elements";
import { DELAY } from "./activity.svelte.ts";
import { count } from "./format.ts";
import { reducedMotion } from "./motion.svelte.ts";

interface Props extends Omit<HTMLImgAttributes, "src" | "alt"> {
  src: string;
  alt: string;
  /** How the image fills the box. */
  fit?: "contain" | "cover";
}

let { src, alt, fit = "contain", loading, ...rest }: Props = $props();

// blocks in the transfer's bar
const BAR = 16;

let box: HTMLElement | undefined = $state();
let url = $state<string>();
let phase = $state<"waiting" | "shown" | "failed">("waiting");
/** The wait lasted long enough to show: the log is up, and the picture scans in. */
let slow = $state(false);
let status = $state<string>();
let total = $state<number>();
let got = $state(0);
let failure = $state("");
let tries = $state(0);

/** What the log calls the picture: a proxied one by its source's address, without the scheme. */
const named = $derived.by(() => {
  const inner = new URL(src, location.href).searchParams.get("url") ?? src;
  return inner.replace(/^https?:\/\//, "");
});
const kb = (n: number) => `${count(Math.round(n / 1024))} KB`;
const filled = $derived(total ? Math.min(BAR, Math.round((got / total) * BAR)) : 0);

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
  const timer = setTimeout(() => (slow = true), DELAY);
  const start = () =>
    fetchInto(controller.signal).catch((e: unknown) => {
      if (controller.signal.aborted) return;
      failure = e instanceof Error ? e.message : String(e);
      phase = "failed";
    });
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
      onload={() => (phase = "shown")}
      onerror={() => {
        failure = "not an image";
        phase = "failed";
      }}
    />
  {/if}
  {#if scan}<span class="sweep" aria-hidden="true"><span class="scanline"></span></span>{/if}
  {#if phase === "waiting" && slow}
    <span class="log" role="status" aria-label="Fetching {alt || 'the picture'}">
      <span class="line">$ fetch {named}</span>
      <!-- there before the answer, empty, so the bar under it never drops a line -->
      <span class="line ok">  {status ?? ""}</span>
      <span class="line"
        >  <span class="bar">{"█".repeat(filled)}{"░".repeat(BAR - filled)}</span> {kb(got)}<span
          class="cursor"
        ></span></span
      >
    </span>
  {:else if phase === "failed"}
    <span class="log" role="alert">
      <span class="line">$ fetch {named}</span>
      <span class="line error">  failed: {failure}</span>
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
  .line {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: pre;
  }
  .ok {
    color: var(--text);
  }
  .bar {
    color: var(--accent);
  }
  .error {
    color: var(--error);
    white-space: pre-wrap;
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
  /* a thumbnail has room for the bar only, an avatar for nothing */
  @container (max-width: 16rem) {
    .log {
      align-items: center;
      justify-content: center;
    }
    .line:not(:has(.bar)) {
      display: none;
    }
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
  @keyframes lsel-scan {
    from {
      clip-path: inset(0 0 100% 0);
    }
    to {
      clip-path: inset(0);
    }
  }
  @keyframes lsel-scanline {
    from {
      transform: translateY(0);
    }
    to {
      transform: translateY(100%);
      opacity: 0;
    }
  }
</style>
