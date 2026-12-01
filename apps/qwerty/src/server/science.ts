// NASA Science's WordPress, where APOD and the Earth Observatory both live: one feed's posts paged, searched, and looked up by slug.

import * as v from "valibot";
import type { Kept } from "./fetcher.ts";
import type { NewPost } from "./posts.ts";
import { chunks, type Fetch, getJson } from "./upstream.ts";

const WP = "https://science.nasa.gov/wp-json/wp/v2";
export const SOURCE = "NASA Science";
// the most WordPress gives at once
const PAGE = 100;

const Article = v.object({
  link: v.string(),
  title: v.object({ rendered: v.string() }),
  content: v.object({ rendered: v.string() }),
});
export type Article = v.InferOutput<typeof Article>;
// `_envelope` puts the page count, otherwise a header, in the body
const Envelope = v.object({
  headers: v.object({ "X-WP-TotalPages": v.number() }),
  body: v.array(Article),
});
const Found = v.array(Article);

/** One feed on the site: its post type, the term that picks its posts, and how a page becomes a post. */
export interface Feed {
  readonly type: string;
  readonly term: Readonly<Record<string, string>>;
  /** Marked once every post has been read; from then on only the newest page is. */
  readonly backfilled: string;
  readonly post: (a: Article) => NewPost | undefined;
}

const ask = (feed: Feed, params: Record<string, string>) =>
  `${WP}/${feed.type}?${new URLSearchParams({ ...feed.term, ...params, _fields: "link,title,content" })}`;

/** Oldest first, so new days can't shift the pages, until all are read; then the newest page each day. */
export async function* every(fetch: Fetch, feed: Feed, kept: Kept, page = PAGE) {
  const full = !kept.done(feed.backfilled);
  for (let n = 1; ; n++) {
    const url = ask(feed, {
      per_page: `${page}`,
      page: `${n}`,
      order: full ? "asc" : "desc",
      _envelope: "",
    });
    const r = await getJson(fetch, SOURCE, url, Envelope);
    for (const a of r.body) {
      const p = feed.post(a);
      if (p !== undefined && !kept.has(p.url)) yield p;
    }
    if (!full || n >= r.headers["X-WP-TotalPages"]) break;
  }
  if (full) kept.markDone(feed.backfilled);
}

// words too common to find a post by
const COMMON = new Set([
  "with",
  "from",
  "over",
  "into",
  "near",
  "after",
  "before",
  "through",
  "their",
  "this",
  "that",
]);

/** A title's words worth searching for alone, longest first. */
export const titleWords = (title: string) =>
  [...new Set(title.split(/[^\p{L}\p{N}]+/u))]
    .filter((w) => w.length >= 4 && !COMMON.has(w.toLowerCase()))
    .sort((a, b) => b.length - a.length);

/** "More" for a post: the feed's search for its whole title, then each of its words, each post once. */
export async function* related(
  fetch: Fetch,
  feed: Feed,
  { url, title }: Pick<NewPost, "url" | "title">,
) {
  const seen = new Set([url]);
  for (const search of [title, ...titleWords(title)]) {
    for (const a of await getJson(fetch, SOURCE, ask(feed, { search, per_page: "10" }), Found)) {
      const p = feed.post(a);
      if (p === undefined || seen.has(p.url)) continue;
      seen.add(p.url);
      yield p;
    }
  }
}

/** Of `posts`, those whose page is still there and still makes a post. */
export async function stillThere(fetch: Fetch, feed: Feed, posts: readonly Pick<NewPost, "url">[]) {
  const still = new Set<string>();
  for (const run of chunks(posts, PAGE)) {
    const slug = run.map(({ url }) => url.replace(/\/$/, "").split("/").at(-1)).join(",");
    for (const a of await getJson(fetch, SOURCE, ask(feed, { slug, per_page: `${PAGE}` }), Found)) {
      const p = feed.post(a);
      if (p !== undefined) still.add(p.url);
    }
  }
  return still;
}
