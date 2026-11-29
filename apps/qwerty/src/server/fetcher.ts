// The daily fetch: asks every source for posts not yet kept; one failing source doesn't stop the rest.

import type { NewPost, Posts } from "./posts.ts";

/** What a source may ask about what is already kept: a post by url, or a step it finished for good (a past month). */
export interface Kept {
  has(url: string): boolean;
  done(key: string): boolean;
  markDone(key: string): void;
}

export type Pull = (kept: Kept) => AsyncIterable<NewPost>;

export const DAY = 24 * 60 * 60 * 1000;

/** Posts added per source; a failed source counts what it gave before failing. */
export async function refresh(
  posts: Posts,
  pulls: Readonly<Record<string, Pull>>,
  now: () => number,
  log: (line: string) => void = console.error,
): Promise<Record<string, number>> {
  const added: Record<string, number> = {};
  for (const [name, pull] of Object.entries(pulls)) {
    added[name] = 0;
    try {
      for await (const p of pull(posts)) {
        if (posts.add(p, now())) added[name]++;
      }
    } catch (e) {
      log(`${name}: ${e instanceof Error ? e.message : e}`);
    }
  }
  return added;
}
