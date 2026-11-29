// Wikipedia's featured articles as posts: each article's intro, under its lead image when that image is free on Commons.

import * as v from "valibot";
import type { NewPost } from "./posts.ts";
import { chunks, type Fetch, getJson } from "./upstream.ts";

const API = "https://en.wikipedia.org/w/api.php";
export const SOURCE = "Wikipedia";

const Links = v.object({
  parse: v.object({ links: v.array(v.object({ ns: v.number(), title: v.string() })) }),
});
const Pages = v.object({
  query: v.object({
    pages: v.array(
      v.object({
        title: v.string(),
        extract: v.optional(v.string()),
        pageimage: v.optional(v.string()),
      }),
    ),
  }),
});
const Meta = v.optional(v.object({ value: v.string() }));
const Files = v.object({
  query: v.object({
    pages: v.array(
      v.object({
        title: v.string(),
        imagerepository: v.optional(v.string()),
        imageinfo: v.optional(
          v.array(
            v.object({
              thumburl: v.string(),
              extmetadata: v.object({ Artist: Meta, LicenseShortName: Meta }),
            }),
          ),
        ),
      }),
    ),
  }),
});

export const query = (params: Record<string, string>) =>
  `${API}?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`;

// Commons' free licenses as it names them; GFDL-only and anything else is left out.
const FREE = /^(CC0|CC BY(-SA)? \d\.\d|Public domain)/;
export const isFree = (license: string) => FREE.test(license);

export const pageUrl = (title: string) =>
  `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;

const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** A free image's resized url, its maker and license, or nothing. */
export async function freeImages(fetch: Fetch, files: readonly string[]) {
  const found = new Map<string, { image: string; credit: string; license: string }>();
  for (const run of chunks(files, 50)) {
    const titles = run.map((f) => `File:${f}`).join("|");
    const params = { action: "query", prop: "imageinfo", titles, iiurlwidth: "1280" };
    const r = await getJson(
      fetch,
      SOURCE,
      query({
        ...params,
        iiprop: "url|extmetadata",
        iiextmetadatafilter: "Artist|LicenseShortName",
      }),
      Files,
    );
    for (const page of r.query.pages) {
      const info = page.imageinfo?.[0];
      const license = info?.extmetadata.LicenseShortName?.value ?? "";
      // "local" files are English Wikipedia's own, often non-free (covers, logos)
      if (info === undefined || page.imagerepository !== "shared" || !isFree(license)) continue;
      const image = new URL(info.thumburl);
      image.search = "";
      const credit = plain(info.extmetadata.Artist?.value ?? "") || "Unknown";
      found.set(page.title.replace(/^File:/, ""), { image: image.href, credit, license });
    }
  }
  return found;
}

/** The featured articles not yet kept (`has`), as posts. */
export async function* featured(fetch: Fetch, has: (url: string) => boolean) {
  const list = await getJson(
    fetch,
    SOURCE,
    query({ action: "parse", page: "Wikipedia:Featured_articles", prop: "links" }),
    Links,
  );
  const titles = list.parse.links
    .filter((l) => l.ns === 0 && !has(pageUrl(l.title)))
    .map((l) => l.title);
  for (const run of chunks(titles, 20)) {
    const params = { action: "query", prop: "extracts|pageimages", titles: run.join("|") };
    const r = await getJson(
      fetch,
      SOURCE,
      query({ ...params, exintro: "1", explaintext: "1", exlimit: "20", piprop: "name" }),
      Pages,
    );
    const pages = r.query.pages.filter((p) => p.extract && p.pageimage);
    const images = await freeImages(
      fetch,
      pages.flatMap((p) => p.pageimage ?? []),
    );
    for (const p of pages) {
      // the page names its image with underscores, the file query answers with spaces
      const image = images.get(p.pageimage?.replaceAll("_", " ") ?? "");
      const text = p.extract?.split("\n")[0]?.trim() ?? "";
      if (image === undefined || text === "") continue;
      yield {
        source: "wikipedia",
        url: pageUrl(p.title),
        title: p.title,
        text,
        ...image,
      } satisfies NewPost;
    }
  }
}
