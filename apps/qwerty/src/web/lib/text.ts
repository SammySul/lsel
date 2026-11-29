// A source's words in sentences, and as many whole ones as fit a box.

// a period after these ends no sentence: "St. Louis", "c. 1850"; "U.S." often does, so it isn't here
const ABBREVIATIONS = new Set([
  "c",
  "ca",
  "fl",
  "b",
  "d",
  "mr",
  "mrs",
  "ms",
  "dr",
  "st",
  "jr",
  "sr",
  "mt",
  "no",
  "vs",
  "gen",
  "col",
  "lt",
  "sgt",
  "capt",
  "rev",
  "prof",
  "inc",
  "ltd",
  "co",
  "e.g",
  "i.e",
]);

/** `text` cut after each sentence's end, spaces kept, so the parts join back into it. */
export function sentences(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (const m of text.matchAll(/[.!?]["'”’)\]]*\s+(?=["'“‘(]?[A-Z0-9])/g)) {
    const word =
      text
        .slice(start, m.index)
        .match(/(\S+)$/)?.[1]
        ?.toLowerCase() ?? "";
    if (m[0].startsWith(".") && (/^[a-z]$/.test(word) || ABBREVIATIONS.has(word))) continue;
    const end = m.index + m[0].length;
    out.push(text.slice(start, end));
    start = end;
  }
  if (start < text.length) out.push(text.slice(start));
  return out;
}

/** Shows the most whole sentences of `text` that fit the element's height, again whenever its size changes; one that alone is too long is left to CSS's line clamp. */
export const fit = (text: string) => (el: HTMLElement) => {
  const parts = sentences(text);
  const run = () => {
    for (let k = parts.length; k >= 1; k--) {
      el.dataset.cut = String(k < parts.length);
      el.textContent = parts.slice(0, k).join("").trimEnd();
      if (el.scrollHeight <= el.clientHeight) return;
    }
  };
  run();
  const observer = new ResizeObserver(run);
  observer.observe(el);
  return () => observer.disconnect();
};
