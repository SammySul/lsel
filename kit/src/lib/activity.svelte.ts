// Counts what is waiting right now, and what it is, for the header's prompt.

/** How long a wait goes unshown, so a fast answer doesn't flash a waiting line or the prompt. */
export const DELAY = 300;

/** What is waiting right now: requests, busy actions, each as a line the prompt can type ("GET /api/feed"). */
export const activity = $state({ count: 0, lines: [] as string[] });

/** Counts one wait, named by `line` for the prompt; the returned function ends it, once. */
export function begin(line = "working"): () => void {
  activity.count++;
  activity.lines.push(line);
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    activity.count--;
    const i = activity.lines.indexOf(line);
    if (i >= 0) activity.lines.splice(i, 1);
  };
}
