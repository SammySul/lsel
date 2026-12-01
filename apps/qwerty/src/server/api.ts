// The JSON API the page calls: the feed, dealt from the kept posts; and the manifest that makes it installable.

import { palette } from "@sammysul/lsel/assets/palette.ts";
import { json, type Routes } from "@sammysul/lsel/server";
import * as v from "valibot";
import { type Feed, PAGE } from "../shared/types.ts";
import type { Media } from "./media.ts";
import type { More } from "./more.ts";
import type { Posts } from "./posts.ts";

const count = (max: number) =>
  v.pipe(v.string(), v.regex(/^\d{1,15}$/), v.transform(Number), v.maxValue(max));

const FeedQuery = v.object({
  seed: v.pipe(v.string(), v.regex(/^[a-z0-9]{8,32}$/)),
  shown: count(10_000_000),
  since: v.optional(count(Number.MAX_SAFE_INTEGER)),
});
const MoreQuery = v.object({ post: count(Number.MAX_SAFE_INTEGER) });

// served rather than a file in public/, so its colors follow the palette
const MANIFEST = JSON.stringify({
  name: "qwerty",
  short_name: "qwerty",
  description: "An endless feed of interesting things",
  start_url: "/",
  display: "standalone",
  background_color: palette.base,
  theme_color: palette.base,
  icons: [{ src: "/favicon.svg", sizes: "any", type: "image/svg+xml" }],
});

export function api(posts: Posts, media: Media, more: More, now: () => number = Date.now): Routes {
  return (_req, url) => {
    if (url.pathname === "/manifest.webmanifest") {
      return new Response(MANIFEST, { headers: { "Content-Type": "application/manifest+json" } });
    }
    if (!url.pathname.startsWith("/api/")) return undefined;
    if (url.pathname === "/api/media") return media.get(url.searchParams.get("url") ?? "", now());
    if (url.pathname === "/api/feed") {
      const q = v.safeParse(FeedQuery, Object.fromEntries(url.searchParams));
      if (!q.success) return json({ error: "a feed needs seed, shown and maybe since" }, 400);
      const { seed, shown, since } = q.output;
      return json({ ...posts.feed(seed, shown, PAGE, since), now: now() } satisfies Feed);
    }
    if (url.pathname === "/api/more") {
      const q = v.safeParse(MoreQuery, Object.fromEntries(url.searchParams));
      if (!q.success) return json({ error: "more needs a post" }, 400);
      const answer = more.ask(q.output.post);
      return answer === undefined ? json({ error: "no such post" }, 404) : json(answer);
    }
    return json({ error: "no such endpoint" }, 404);
  };
}
