// The rolling recheck: each day about a 30th of every source's posts asked about again; what the source no longer has as an open post is removed.

import type { Post, Source } from "../shared/types.ts";
import type { Posts } from "./posts.ts";

/** Of `posts`, the urls their source still has as open posts; it throws when it can't tell. */
export type Check = (posts: readonly Post[]) => Promise<ReadonlySet<string>>;

/** Each post is rechecked about this often. */
export const CYCLE_DAYS = 30;
// a source that suddenly drops more than this share has more likely changed its shape than lost them
const MOST_GONE = 0.5;

/** Posts checked and removed per source; a source that failed, or dropped too many, removes none. */
export async function recheck(
  posts: Posts,
  checks: Readonly<Partial<Record<Source, Check>>>,
  now: () => number,
  log: (line: string) => void = console.error,
): Promise<Record<string, { checked: number; removed: number }>> {
  const done: Record<string, { checked: number; removed: number }> = {};
  for (const [source, check] of Object.entries(checks) as [Source, Check][]) {
    const due = posts.due(source, Math.ceil(posts.count(source) / CYCLE_DAYS));
    try {
      const still = await check(due);
      const gone = due.filter((p) => !still.has(p.url));
      if (gone.length > due.length * MOST_GONE) {
        log(`${source}: ${gone.length} of ${due.length} gone at once; nothing removed`);
        done[source] = { checked: 0, removed: 0 };
        continue;
      }
      posts.checked(
        due.map((p) => p.id),
        gone.map((p) => p.id),
        now(),
      );
      done[source] = { checked: due.length, removed: gone.length };
    } catch (e) {
      log(`${source}: ${e instanceof Error ? e.message : e}`);
      done[source] = { checked: 0, removed: 0 };
    }
  }
  return done;
}
