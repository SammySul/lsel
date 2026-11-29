// The JSON API the page calls: the feed, dealt from the kept posts.

import { json, type Routes } from "@sammysul/lsel/server";
import * as v from "valibot";
import type { Feed } from "../shared/types.ts";
import type { Media } from "./media.ts";
import type { Posts } from "./posts.ts";

export const PAGE = 10;

const count = (max: number) =>
  v.pipe(v.string(), v.regex(/^\d{1,15}$/), v.transform(Number), v.maxValue(max));

const FeedQuery = v.object({
  seed: v.pipe(v.string(), v.regex(/^[a-z0-9]{8,32}$/)),
  shown: count(10_000_000),
  since: v.optional(count(Number.MAX_SAFE_INTEGER)),
});

export function api(posts: Posts, media: Media, now: () => number = Date.now): Routes {
  return (_req, url) => {
    if (!url.pathname.startsWith("/api/")) return undefined;
    if (url.pathname === "/api/media") return media.get(url.searchParams.get("url") ?? "", now());
    if (url.pathname === "/api/feed") {
      const q = v.safeParse(FeedQuery, Object.fromEntries(url.searchParams));
      if (!q.success) return json({ error: "a feed needs seed, shown and maybe since" }, 400);
      const { seed, shown, since } = q.output;
      return json(posts.feed(seed, shown, PAGE, since) satisfies Feed);
    }
    return json({ error: "no such endpoint" }, 404);
  };
}
