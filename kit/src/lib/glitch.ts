// The glitch for one element, played when something happens to it, never on its own (DESIGN.md, Motion).

import type { Attachment } from "svelte/attachments";

const play =
  (name: "lsel-tear" | "lsel-flick"): Attachment<HTMLElement> =>
  (node) => {
    // both taken off, then this one put back: it runs again on the same element, and a flick left behind can't outrank a tear
    node.classList.remove("lsel-tear", "lsel-flick");
    void node.offsetWidth;
    node.classList.add(name);
    const done = () => node.classList.remove(name);
    node.addEventListener("animationend", done, { once: true });
    return () => node.removeEventListener("animationend", done);
  };

/** Tears the element in as it appears, and again whenever `key` changes: a panel opening, an error landing, a tab's new content. */
export const tear = (key?: unknown): Attachment<HTMLElement> => {
  void key;
  return play("lsel-tear");
};

/** Redraws the element like a terminal line as it appears, and whenever `key` changes: a word changing in place. */
export const flick = (key?: unknown): Attachment<HTMLElement> => {
  void key;
  return play("lsel-flick");
};
