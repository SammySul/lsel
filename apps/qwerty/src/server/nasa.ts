// NASA's Astronomy Picture of the Day as posts: still images credited to NASA only, as APOD says only those are public domain.

import * as v from "valibot";
import type { Kept } from "./fetcher.ts";
import { decode, plain } from "./html.ts";
import type { NewPost } from "./posts.ts";
import { chunks, type Fetch, getJson } from "./upstream.ts";

// APOD's own API answers every date with a placeholder since the archive moved to NASA Science's WordPress
const API = "https://science.nasa.gov/wp-json/wp/v2/image-article";
const CATEGORY = "22766";
export const SOURCE = "NASA Science";
/** Marked once every APOD has been read; from then on only the newest page is. */
export const BACKFILLED = "nasa:backfilled";
// the most WordPress gives at once
const PAGE = 100;

// `_envelope` puts the page count, otherwise a header, in the body
const Envelope = v.object({
  headers: v.object({ "X-WP-TotalPages": v.number() }),
  body: v.array(
    v.object({
      link: v.string(),
      title: v.object({ rendered: v.string() }),
      content: v.object({ rendered: v.string() }),
    }),
  ),
});
type Article = v.InferOutput<typeof Envelope>["body"][number];

/** A table row's text, the migrated archive's stray spaces before punctuation taken out. */
const tidy = (html: string) =>
  plain(html)
    .replace(/\s+([,.;:!?)])/g, "$1")
    .replace(/\(\s+/g, "(");

/** An APOD page as a post, or nothing: a video, no explanation, a copyright, or a credit not naming NASA. */
export function post(a: Article): NewPost | undefined {
  const html = a.content.rendered;
  const media = html.match(/media-detail-hero__media[\s\S]*?<h1/)?.[0] ?? "";
  const image = media.match(/<img[^>]*\ssrc="([^"]+)"/)?.[1];
  if (image === undefined || /<(video|iframe)\b/.test(media)) return undefined;
  const explanation = html.match(/media-detail-hero__description">([\s\S]*?)<\/p>/)?.[1] ?? "";
  const text = tidy(explanation.split(/<strong>Tomorrow/)[0] ?? "").replace(/^Explanation:\s*/, "");
  const credits = [
    ...html.matchAll(/<th scope="row"[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/g),
  ]
    .map(([, label = "", value = ""]) => [plain(label), tidy(value)] as const)
    .filter(([label]) => /credit|copyright|license/i.test(label));
  // the migration left some "Credit & Copyright:" inside a row labeled "Credit"
  if (credits.some(([label, value]) => /copyright|license/i.test(`${label} ${value}`))) {
    return undefined;
  }
  const credit = credits.map(([, value]) => value.replace(/^(\w+ )?Credit\b:?\s*/, "")).join("; ");
  if (text === "" || !/\bNASA\b/.test(credit)) return undefined;
  return {
    source: "nasa",
    url: a.link,
    title: decode(a.title.rendered).replace(/^APOD: \d{4} \w+ \d{1,2} [–-] /, ""),
    text,
    image: decode(image),
    credit,
    license: "Public domain",
  };
}

/** Oldest first, so new days can't shift the pages, until all are read; then the newest page each day. */
export async function* pictures(fetch: Fetch, kept: Kept, page = PAGE) {
  const full = !kept.done(BACKFILLED);
  for (let n = 1; ; n++) {
    const q = new URLSearchParams({
      categories: CATEGORY,
      per_page: `${page}`,
      page: `${n}`,
      order: full ? "asc" : "desc",
      _fields: "link,title,content",
      _envelope: "",
    });
    const r = await getJson(fetch, SOURCE, `${API}?${q}`, Envelope);
    for (const a of r.body) {
      const p = post(a);
      if (p !== undefined && !kept.has(p.url)) yield p;
    }
    if (!full || n >= r.headers["X-WP-TotalPages"]) break;
  }
  if (full) kept.markDone(BACKFILLED);
}

const Found = v.array(Envelope.entries.body.item);
// words too common to find a picture by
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

/** "More" for a picture: APOD's search for its whole title, then each of its words. */
export async function* related(fetch: Fetch, { url, title }: Pick<NewPost, "url" | "title">) {
  for (const search of [title, ...titleWords(title)]) {
    const q = new URLSearchParams({
      categories: CATEGORY,
      search,
      per_page: "10",
      _fields: "link,title,content",
    });
    for (const a of await getJson(fetch, SOURCE, `${API}?${q}`, Found)) {
      const p = post(a);
      if (p !== undefined && p.url !== url) yield p;
    }
  }
}

/** Of `posts`, the pictures still there, still images credited to NASA. */
export async function stillThere(fetch: Fetch, posts: readonly Pick<NewPost, "url">[]) {
  const still = new Set<string>();
  for (const run of chunks(posts, PAGE)) {
    const slug = run.map(({ url }) => url.replace(/\/$/, "").split("/").at(-1)).join(",");
    const q = new URLSearchParams({
      categories: CATEGORY,
      slug,
      per_page: `${PAGE}`,
      _fields: "link,title,content",
    });
    for (const a of await getJson(fetch, SOURCE, `${API}?${q}`, Found)) {
      const p = post(a);
      if (p !== undefined) still.add(p.url);
    }
  }
  return still;
}
