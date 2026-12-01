// NASA's Astronomy Picture of the Day as posts: still images credited to NASA only, as APOD says only those are public domain.

import type { Kept } from "./fetcher.ts";
import { decode, plain } from "./html.ts";
import type { NewPost } from "./posts.ts";
import {
  type Article,
  every,
  type Feed,
  related as search,
  stillThere as still,
} from "./science.ts";
import type { Fetch } from "./upstream.ts";

/** Marked once every APOD has been read; from then on only the newest page is. */
export const BACKFILLED = "nasa:backfilled";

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

// APOD's own API answers every date with a placeholder since the archive moved to NASA Science's WordPress
const APOD: Feed = {
  type: "image-article",
  term: { categories: "22766" },
  backfilled: BACKFILLED,
  post,
};

export const pictures = (fetch: Fetch, kept: Kept, page?: number) => every(fetch, APOD, kept, page);

/** "More" for a picture: APOD's search for its whole title, then each of its words. */
export const related = (fetch: Fetch, p: Pick<NewPost, "url" | "title">) => search(fetch, APOD, p);

/** Of `posts`, the pictures still there, still images credited to NASA. */
export const stillThere = (fetch: Fetch, posts: readonly Pick<NewPost, "url">[]) =>
  still(fetch, APOD, posts);
