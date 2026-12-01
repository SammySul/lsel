<!-- The thin bar at the top while anything waits longer than a moment. -->
<script lang="ts">
import { activity, DELAY } from "./activity.svelte.ts";

let shown = $state(false);
const waiting = $derived(activity.count > 0);

$effect(() => {
  if (!waiting) {
    shown = false;
    return;
  }
  const timer = setTimeout(() => (shown = true), DELAY);
  return () => clearTimeout(timer);
});
</script>

<div class="lsel-loading" class:shown aria-hidden="true"><div class="segment"></div></div>

<style>
  .lsel-loading {
    position: fixed;
    inset: 0 0 auto;
    z-index: 1;
    height: 2px;
    overflow: hidden;
    pointer-events: none;
    opacity: 0;
    transition: opacity var(--motion) var(--ease);
  }
  /* appearing, it settles in (DESIGN.md, Interaction) */
  .shown {
    opacity: 1;
    transition-timing-function: var(--ease-out);
  }
  /* a short scanline jumping edge to edge and back like a CRT refresh, split red and blue at its edges: waiting, not progress */
  .segment {
    position: relative;
    width: 20%;
    height: 100%;
    background: var(--accent);
    animation: lsel-loading 1.6s steps(12, jump-none) infinite alternate;
  }
  .segment::before,
  .segment::after {
    position: absolute;
    top: 0;
    width: 3px;
    height: 100%;
    content: "";
  }
  .segment::before {
    left: -3px;
    background: var(--term-4);
  }
  .segment::after {
    right: -3px;
    background: var(--term-9);
  }
  @keyframes lsel-loading {
    from {
      transform: translateX(0);
    }
    to {
      transform: translateX(400%);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .segment {
      width: 100%;
      animation: none;
    }
    .segment::before,
    .segment::after {
      display: none;
    }
  }
</style>
