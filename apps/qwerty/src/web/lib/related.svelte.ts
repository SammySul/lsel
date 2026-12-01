// A post's related posts, asked of the server once a visit and kept; the server hands them out as its source answers.

import { begin } from "@sammysul/lsel";
import type { Post } from "../../shared/types.ts";
import { SOURCE_NAMES } from "../../shared/types.ts";
import { fetchMore } from "./api.ts";

// how often the server is asked again while the source is still being asked
const POLL = 700;

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    signal.addEventListener("abort", abort, { once: true });
  });

export class Related {
  posts = $state.raw<readonly Post[]>([]);
  pending = $state(false);
  error = $state<string | null>(null);
  readonly of: Post;
  readonly #signal: AbortSignal;

  constructor(of: Post, signal: AbortSignal) {
    this.of = of;
    this.#signal = signal;
    void this.ask();
  }

  /** Asks until the source is done; again after a failure (a retry). */
  async ask(): Promise<void> {
    if (this.pending) return;
    this.pending = true;
    this.error = null;
    // one wait for the header's prompt, however many quick polls it takes
    const end = begin(`GET /api/more?post=${this.of.id}`);
    try {
      for (;;) {
        const answer = await fetchMore(this.#signal, this.of.id);
        this.posts = answer.posts;
        if (answer.error !== undefined) throw new Error(answer.error);
        if (!answer.pending) break;
        await sleep(POLL, this.#signal);
      }
      if (this.posts.length === 0) {
        throw new Error(`Nothing related from ${SOURCE_NAMES[this.of.source].name}`);
      }
    } catch (e) {
      if (!this.#signal.aborted) this.error = e instanceof Error ? e.message : String(e);
    } finally {
      end();
      this.pending = false;
    }
  }
}

/** One Related per post for as long as `signal` lives, so opening a post's related again asks nothing. */
export function relatedOf(signal: AbortSignal): (post: Post) => Related {
  const kept = new Map<number, Related>();
  return (post) => {
    let r = kept.get(post.id);
    if (r === undefined) {
      r = new Related(post, signal);
      kept.set(post.id, r);
    } else if (r.error !== null) {
      void r.ask();
    }
    return r;
  };
}
