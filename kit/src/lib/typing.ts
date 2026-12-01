// A line typed out a character at a time, as the terminal prints it; whole at once under reduced motion.

import type { Attachment } from "svelte/attachments";
import { reducedMotion } from "./motion.svelte.ts";

/** A character every this many ms: the header prompt's pace. */
export const TYPE_MS = 22;

/** Fills the element with `text` a character at a time, then calls `done`; a long line given `within` ms types several a tick to finish in it. */
export const typing =
  (text: string, done?: () => void, within = Number.POSITIVE_INFINITY): Attachment<HTMLElement> =>
  (node) => {
    if (reducedMotion()) {
      node.textContent = text;
      done?.();
      return;
    }
    const step = Math.max(1, Math.ceil((text.length * TYPE_MS) / within));
    let n = 0;
    node.textContent = "";
    const timer = setInterval(() => {
      n = Math.min(text.length, n + step);
      node.textContent = text.slice(0, n);
      if (n < text.length) return;
      clearInterval(timer);
      done?.();
    }, TYPE_MS);
    return () => clearInterval(timer);
  };
