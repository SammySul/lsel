// "More" for a post: its source asked for related posts in the background, kept like any other, handed out as they arrive.

import type { More as Answer, Post, Source } from "../shared/types.ts";
import type { NewPost, Posts } from "./posts.ts";

/** A source's posts related to one of its own, best first; asked lazily, so stopping early asks no more. */
export type Related = (post: Post) => AsyncIterable<NewPost>;

/** Related posts per "more". */
export const MORE = 5;
// a finished answer is handed out again for this long, then asked afresh
const KEEP = 60 * 60 * 1000;

interface Job {
  readonly posts: Post[];
  pending: boolean;
  error?: string;
  at: number;
}

export class More {
  readonly #posts: Posts;
  readonly #related: Readonly<Record<Source, Related>>;
  readonly #now: () => number;
  readonly #jobs = new Map<number, Job>();

  constructor(posts: Posts, related: Readonly<Record<Source, Related>>, now = Date.now) {
    this.#posts = posts;
    this.#related = related;
    this.#now = now;
  }

  /** What has arrived for post `id` so far, the asking started by the first call; nothing for an unknown post. */
  ask(id: number): Answer | undefined {
    const post = this.#posts.get(id);
    if (post === undefined) return undefined;
    const now = this.#now();
    for (const [k, j] of this.#jobs) if (!j.pending && now - j.at > KEEP) this.#jobs.delete(k);
    let job = this.#jobs.get(id);
    if (job === undefined) {
      job = { posts: [], pending: true, at: now };
      this.#jobs.set(id, job);
      void this.#run(post, job);
    }
    if (job.error === undefined) return { posts: [...job.posts], pending: job.pending };
    // a failure is said once, so asking again (a retry) asks the source again
    this.#jobs.delete(id);
    return { posts: [...job.posts], pending: false, error: job.error };
  }

  async #run(post: Post, job: Job) {
    try {
      for await (const p of this.#related[post.source](post)) {
        if (p.url === post.url || job.posts.some((q) => q.url === p.url)) continue;
        this.#posts.add(p, this.#now());
        const kept = this.#posts.byUrl(p.url);
        if (kept !== undefined) job.posts.push(kept);
        if (job.posts.length >= MORE) break;
      }
    } catch (e) {
      job.error = e instanceof Error ? e.message : String(e);
    } finally {
      job.pending = false;
      job.at = this.#now();
    }
  }
}
