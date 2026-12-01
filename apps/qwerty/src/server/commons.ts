// Commons' featured pictures as posts: each file's English description under it, free licenses only.

import * as v from "valibot";
import type { Kept } from "./fetcher.ts";
import { plain } from "./html.ts";
import type { NewPost } from "./posts.ts";
import { chunks, type Fetch, getJson } from "./upstream.ts";
import { isFree } from "./wikipedia.ts";

const API = "https://commons.wikimedia.org/w/api.php";
export const SOURCE = "Wikimedia Commons";
const CATEGORY = "Category:Featured_pictures_on_Wikimedia_Commons";
/** Marked once every featured picture has been read; from then on only the recent ones are. */
export const BACKFILLED = "commons:backfilled";
/** How far back a daily run reads, so a few days down misses nothing. */
export const RECENT_DAYS = 30;

// a description in several languages comes as {en, de, …, _type: "lang"}; one without a language tag, as a string
const Text = v.optional(
  v.object({ value: v.union([v.string(), v.record(v.string(), v.string())]) }),
);
const Batch = v.object({
  continue: v.optional(v.record(v.string(), v.string())),
  query: v.optional(
    v.object({
      pages: v.array(
        v.object({
          title: v.string(),
          imageinfo: v.optional(
            v.array(
              v.object({
                thumburl: v.string(),
                descriptionurl: v.string(),
                mediatype: v.string(),
                extmetadata: v.object({
                  ObjectName: Text,
                  ImageDescription: Text,
                  Artist: Text,
                  LicenseShortName: Text,
                }),
              }),
            ),
          ),
        }),
      ),
    }),
  ),
});
type Page = NonNullable<v.InferOutput<typeof Batch>["query"]>["pages"][number];

const english = (t: v.InferOutput<typeof Text>) =>
  t === undefined ? "" : plain(typeof t.value === "string" ? t.value : (t.value.en ?? ""));

/** A featured picture as a post, or nothing: not a still image, not free, or not described in English. */
export function post(page: Page): NewPost | undefined {
  const info = page.imageinfo?.[0];
  if (info === undefined || !["BITMAP", "DRAWING"].includes(info.mediatype)) return undefined;
  const meta = info.extmetadata;
  const license = english(meta.LicenseShortName);
  const text = english(meta.ImageDescription);
  if (!isFree(license) || text === "") return undefined;
  const image = new URL(info.thumburl);
  image.search = "";
  return {
    source: "commons",
    url: info.descriptionurl,
    title: english(meta.ObjectName) || page.title.replace(/^File:(.*)\.\w+$/, "$1"),
    text,
    image: image.href,
    credit: english(meta.Artist) || "Unknown",
    license,
  };
}

// what a post needs of a file
const IMAGE_PARAMS = {
  action: "query",
  format: "json",
  formatversion: "2",
  prop: "imageinfo",
  iiprop: "url|extmetadata|mediatype",
  iiurlwidth: "1280",
  iiextmetadatafilter: "ObjectName|ImageDescription|Artist|LicenseShortName",
  iiextmetadatamultilang: "1",
};
// ...of each file a category lists
const PICTURE_PARAMS = {
  ...IMAGE_PARAMS,
  generator: "categorymembers",
  gcmtype: "file",
  gcmsort: "timestamp",
  gcmdir: "desc",
};

/** Newest first: every featured picture until the first full read is done, then those of the last RECENT_DAYS. */
export async function* featuredPictures(fetch: Fetch, kept: Kept, now: Date) {
  const full = !kept.done(BACKFILLED);
  const since = new Date(now.getTime() - RECENT_DAYS * 24 * 60 * 60 * 1000);
  const params: Record<string, string> = {
    ...PICTURE_PARAMS,
    gcmtitle: CATEGORY,
    gcmlimit: "50",
    ...(full ? {} : { gcmend: since.toISOString() }),
  };
  let more: Record<string, string> = {};
  for (;;) {
    const r = await getJson(
      fetch,
      SOURCE,
      `${API}?${new URLSearchParams({ ...params, ...more })}`,
      Batch,
    );
    for (const page of r.query?.pages ?? []) {
      const p = post(page);
      if (p !== undefined && !kept.has(p.url)) yield p;
    }
    if (r.continue === undefined) break;
    more = r.continue;
  }
  if (full) kept.markDone(BACKFILLED);
}

const Categories = v.object({
  query: v.object({
    pages: v.array(v.object({ categories: v.optional(v.array(v.object({ title: v.string() }))) })),
  }),
});
// pictures asked per category for one "more"
const PER_CATEGORY = "10";

/** "More" for a picture: the newest others in its featured categories, by subject ("of") before by maker ("by"). */
export async function* related(fetch: Fetch, { url }: Pick<NewPost, "url">) {
  const file = decodeURIComponent(url.replace(/^.*\/wiki\//, ""));
  const q = { action: "query", format: "json", formatversion: "2", prop: "categories" };
  const r = await getJson(
    fetch,
    SOURCE,
    `${API}?${new URLSearchParams({ ...q, titles: file, clshow: "hidden", cllimit: "max" })}`,
    Categories,
  );
  const cats = (r.query.pages[0]?.categories ?? []).map((c) => c.title);
  const of = cats.filter((c) => c.startsWith("Category:Featured pictures of "));
  const by = cats.filter((c) => c.startsWith("Category:Featured pictures by "));
  for (const gcmtitle of [...of, ...by]) {
    const params = { ...PICTURE_PARAMS, gcmtitle, gcmlimit: PER_CATEGORY };
    const members = await getJson(fetch, SOURCE, `${API}?${new URLSearchParams(params)}`, Batch);
    for (const page of members.query?.pages ?? []) {
      const p = post(page);
      if (p !== undefined && p.url !== url) yield p;
    }
  }
}

/** Of `posts`, those whose file is still there, a still image, free and described in English. */
export async function stillThere(fetch: Fetch, posts: readonly Pick<NewPost, "url">[]) {
  const files = posts.map(({ url }) => decodeURIComponent(url.replace(/^.*\/wiki\//, "")));
  const still = new Set<string>();
  for (const run of chunks(files, 50)) {
    const params = { ...IMAGE_PARAMS, titles: run.join("|") };
    const r = await getJson(fetch, SOURCE, `${API}?${new URLSearchParams(params)}`, Batch);
    for (const page of r.query?.pages ?? []) {
      const p = post(page);
      if (p !== undefined) still.add(p.url);
    }
  }
  return still;
}
