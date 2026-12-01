// NASA Earth Observatory's Image of the Day as posts: still images NASA made, with no outside image or licensed data in their credit.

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

/** Marked once every Image of the Day has been read; from then on only the newest page is. */
export const BACKFILLED = "earth:backfilled";

// NASA's own work is public domain; these name someone else's image or data, or a license on it
const NOT_NASA =
  /copyright|©|rights reserved|courtesy(?!\s+(of\s+)?(the\s+)?NASA)|permission|Copernicus|Sentinel|Maxar|DigitalGlobe|Planet\b|PlanetScope|Airbus|ORBIMAGE|GeoEye|IKONOS|\bESA\b|JAXA/i;

/** An Image of the Day as a post, or nothing: a video or GIF, no story, or a credit not NASA's alone. */
export function post(a: Article): NewPost | undefined {
  const html = a.content.rendered;
  const media = html.match(/class="hds-media[\s\S]*?<\/figure>/)?.[0] ?? "";
  const image = media.match(/<img[^>]*\ssrc="([^"]+)"/)?.[1];
  if (image === undefined || /<(video|iframe)\b/.test(media) || /\.gif\b/i.test(image)) {
    return undefined;
  }
  const paragraphs = [...html.matchAll(/<p class="wp-block-paragraph">([\s\S]*?)<\/p>/g)].map(
    ([, p = ""]) => p,
  );
  // the credit is the italic paragraph naming who made the image; others in italics are captions
  const at = paragraphs.findIndex((p) =>
    /^<em>\s*(NASA|Astronaut photograph)/.test(decode(p).trim()),
  );
  if (at < 0) return undefined;
  const credits = plain(paragraphs[at] ?? "");
  // the first sentence names the image's makers; the rest the writer, the camera, or other pictures
  const [first = "", ...rest] = credits.split(/(?<!\b[A-Z])\.\s+(?=[A-Z])/);
  if (NOT_NASA.test(credits) || /(?<!NASA )\bphoto(graph)?s? (by|courtesy)/i.test(rest.join(" "))) {
    return undefined;
  }
  const text = paragraphs
    .slice(0, at)
    .filter((p) => !p.startsWith("<em>"))
    .map(plain)
    .filter((p) => p !== "")
    .join(" ");
  if (text === "") return undefined;
  const credit = first
    .replace(/\s+was (acquired|taken)\b.*$/, "")
    .replace(/\s+([,.])/g, "$1")
    .replace(/\.$/, "");
  return {
    source: "earth",
    url: a.link,
    title: decode(a.title.rendered),
    text,
    image: decode(image),
    credit,
    license: "Public domain",
  };
}

const IMAGE_OF_THE_DAY: Feed = {
  type: "posts",
  term: { "science-org": "22453" },
  backfilled: BACKFILLED,
  post,
};

export const images = (fetch: Fetch, kept: Kept, page?: number) =>
  every(fetch, IMAGE_OF_THE_DAY, kept, page);

/** "More" for an image: the Earth Observatory's search for its whole title, then each of its words. */
export const related = (fetch: Fetch, p: Pick<NewPost, "url" | "title">) =>
  search(fetch, IMAGE_OF_THE_DAY, p);

/** Of `posts`, the images still there and still NASA's alone. */
export const stillThere = (fetch: Fetch, posts: readonly Pick<NewPost, "url">[]) =>
  still(fetch, IMAGE_OF_THE_DAY, posts);
