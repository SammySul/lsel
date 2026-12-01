// Waiting text in Mr. Robot's way: it decrypts, random characters resolving left to right into the words.

import type { Attachment } from "svelte/attachments";
import { reducedMotion } from "./motion.svelte.ts";

const NOISE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#$%&*@!?<>/\\";
/** How long the whole text takes to resolve, whatever its length. */
export const SCRAMBLE_MS = 600;
// characters still scrambling ahead of the resolved ones
const AHEAD = 6;

/** `text` at `progress` (0 to 1): resolved up to there, noise just ahead, nothing yet beyond; spaces stay spaces. */
export function scrambled(
  text: string,
  progress: number,
  noise: () => number = Math.random,
): string {
  const chars = [...text];
  const resolved = Math.floor(Math.min(1, Math.max(0, progress)) * chars.length);
  return chars
    .slice(0, Math.min(chars.length, resolved + AHEAD))
    .map((c, i) =>
      i < resolved || /\s/.test(c) ? c : (NOISE[Math.floor(noise() * NOISE.length)] ?? c),
    )
    .join("");
}

/** Fills the element with `text`, decrypting it in; at once under reduced motion. Hide it from screen readers and say `text` beside it. */
export const scramble =
  (text: string): Attachment<HTMLElement> =>
  (node) => {
    if (reducedMotion()) {
      node.textContent = text;
      return;
    }
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = (now - start) / SCRAMBLE_MS;
      node.textContent = scrambled(text, progress);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    step(start);
    return () => cancelAnimationFrame(frame);
  };
