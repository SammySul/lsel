// Calls the server's API; getJson turns a failure into a message for the screen.

import { getJson } from "@sammysul/lsel";
import type { Feed, More } from "../../shared/types.ts";

export function fetchFeed(signal: AbortSignal, seed: string, shown: number, since?: number) {
  const q = new URLSearchParams({ seed, shown: String(shown) });
  if (since !== undefined) q.set("since", String(since));
  return getJson<Feed>(`/api/feed?${q}`, signal, "qwerty");
}

/** What has arrived of a post's related posts so far. */
export const fetchMore = (signal: AbortSignal, post: number) =>
  getJson<More>(`/api/more?post=${post}`, signal, "qwerty");

/** A source's image through our own server, the only origin the CSP allows. */
export const media = (url: string) => `/api/media?${new URLSearchParams({ url })}`;
