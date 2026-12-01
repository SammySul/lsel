<!-- An image that says it's waiting, decrypting its line in its own box, tears in when it arrives late, and says so in place when it fails. -->
<script lang="ts">
import { untrack } from "svelte";
import type { HTMLImgAttributes } from "svelte/elements";
import { begin, DELAY } from "./activity.svelte.ts";
import { reducedMotion } from "./motion.svelte.ts";
import { scramble } from "./scramble.ts";

interface Props extends Omit<HTMLImgAttributes, "src" | "alt"> {
  src: string;
  alt: string;
  /** What it waits for, named: "Fetching from The Met…". */
  waiting?: string;
  /** How the image fills the box. */
  fit?: "contain" | "cover";
}

let { src, alt, waiting = "Fetching picture…", fit = "contain", ...rest }: Props = $props();

let img: HTMLImageElement | undefined = $state();
let phase = $state<"waiting" | "shown" | "failed">("waiting");
/** The wait lasted long enough to show: the image tears in when it comes. */
let slow = $state(false);
let tries = $state(0);

/** Ends the wait the loading bar counts; set while one runs. */
let end: (() => void) | undefined;

$effect(() => {
  // a new src (or a retry) waits afresh
  void src;
  void tries;
  // settled before this ran (cached, or refused at once): no wait to count
  if (img?.complete) {
    phase = img.naturalWidth > 0 ? "shown" : "failed";
    return;
  }
  phase = "waiting";
  slow = false;
  // a lazy one off screen may never load: it can't hold the bar up
  // untracked: begin() reads the count it raises, which would rerun this effect
  end = rest.loading === "lazy" ? undefined : untrack(begin);
  const timer = setTimeout(() => (slow = true), DELAY);
  return () => {
    clearTimeout(timer);
    end?.();
  };
});

function loaded(): void {
  end?.();
  phase = "shown";
}

function failed(): void {
  end?.();
  phase = "failed";
}

const tear = $derived(phase === "shown" && slow && !reducedMotion());
</script>

<span class="lsel-picture" class:shown={phase === "shown"}>
  {#key tries}
    <img
      {...rest}
      bind:this={img}
      {src}
      {alt}
      class:tear
      style:object-fit={fit}
      onload={loaded}
      onerror={failed}
    />
  {/key}
  {#if phase === "waiting" && slow}
    <span class="note lsel-appear" role="status">
      <span class="lsel-sr">{waiting}</span><span aria-hidden="true" {@attach scramble(waiting)}></span>
    </span>
  {:else if phase === "failed"}
    <span class="note failed" role="alert">
      <span>The picture didn't load.</span>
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
  .note {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    align-items: center;
    justify-content: center;
    padding: var(--space-2);
    color: var(--subtle);
    text-align: center;
  }
  .failed {
    color: var(--error);
  }
  /* thumbnails stay quiet, many at once would be noise: the loading bar says it, and they just appear */
  @container (max-width: 16rem) {
    .note:not(.failed) {
      display: none;
    }
    .tear {
      animation: none;
    }
    .failed span {
      display: none;
    }
  }
  /* an avatar's box fits not even the button */
  @container (max-width: 6rem) {
    .failed {
      display: none;
    }
  }
  /* a late arrival tears in like the frame's glitch: bands sliding, red and blue split */
  .tear {
    animation: lsel-tear var(--motion-slow) steps(1, end);
  }
  @keyframes lsel-tear {
    0% {
      clip-path: inset(0 0 62% 0);
      filter: drop-shadow(4px 0 var(--term-1)) drop-shadow(-4px 0 var(--term-4));
      transform: translateX(-12px);
    }
    25% {
      clip-path: inset(38% 0 18% 0);
      transform: translateX(16px);
    }
    50% {
      clip-path: inset(8% 0 40% 0);
      transform: translateX(-6px);
    }
    75% {
      clip-path: inset(0);
      filter: drop-shadow(2px 0 var(--term-1)) drop-shadow(-2px 0 var(--term-4));
      transform: translateX(2px);
    }
    100% {
      clip-path: none;
      filter: none;
      transform: none;
    }
  }
</style>
