// Wikipedia's featured and unusual articles as posts: each article's intro, under its lead image when that image is free on Commons.

import * as v from "valibot";
import { plain } from "./html.ts";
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

/** Articles as posts, in the order named: each one's intro under its free lead image; redirects followed. */
export async function* articles(fetch: Fetch, titles: readonly string[]) {
  for (const run of chunks(titles, 20)) {
    const params = { action: "query", prop: "extracts|pageimages", titles: run.join("|") };
    const r = await getJson(
      fetch,
      SOURCE,
      query({
        ...params,
        redirects: "1",
        exintro: "1",
        explaintext: "1",
        exlimit: "20",
        piprop: "name",
      }),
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

/** The featured articles not yet kept (`has`), as posts. */
export async function* featured(fetch: Fetch, has: (url: string) => boolean) {
  const list = await getJson(
    fetch,
    SOURCE,
    query({ action: "parse", page: "Wikipedia:Featured_articles", prop: "links" }),
    Links,
  );
  yield* articles(
    fetch,
    list.parse.links.filter((l) => l.ns === 0 && !has(pageUrl(l.title))).map((l) => l.title),
  );
}

const Transcluded = v.object({
  query: v.object({
    pages: v.array(v.object({ templates: v.optional(v.array(v.object({ title: v.string() }))) })),
  }),
});
const Wikitext = v.object({ parse: v.object({ wikitext: v.string() }) });
const UNUSUAL = "Wikipedia:Unusual articles";

/** The articles a list's tables name in bold, its entries; links to other namespaces left out. */
export const boldLinks = (wikitext: string) => [
  ...new Set(
    [...wikitext.matchAll(/'''\[\[([^\]|#]+)/g)]
      .map(([, t = ""]) => t.trim())
      .filter(
        (t) => !/^:|^(Special|Talk|Category|File|Wikipedia|Portal|Template|Help|User):/.test(t),
      ),
  ),
];

/** The unusual articles not yet kept, as posts: the entries of every section the list pulls in. */
export async function* unusual(fetch: Fetch, has: (url: string) => boolean) {
  const list = await getJson(
    fetch,
    SOURCE,
    query({
      action: "query",
      prop: "templates",
      titles: UNUSUAL,
      tlnamespace: "4",
      tllimit: "max",
    }),
    Transcluded,
  );
  const sections = (list.query.pages[0]?.templates ?? [])
    .map((t) => t.title)
    .filter((t) => t.startsWith(`${UNUSUAL}/`));
  const titles = new Set<string>();
  for (const page of sections) {
    const r = await getJson(
      fetch,
      SOURCE,
      query({ action: "parse", page, prop: "wikitext" }),
      Wikitext,
    );
    for (const t of boldLinks(r.parse.wikitext)) titles.add(t);
  }
  yield* articles(
    fetch,
    [...titles].filter((t) => !has(pageUrl(t))),
  );
}

const Lead = v.object({ parse: v.object({ text: v.string() }) });
// links followed for one "more": enough that a few have free images
const LEAD_LINKS = 20;

/** The articles a lead's paragraphs link to, in order: no other namespaces, no anchors. */
export const leadLinks = (html: string) => [
  ...new Set(
    [...html.matchAll(/<p>([\s\S]*?)<\/p>/g)].flatMap(([, p = ""]) =>
      [...p.matchAll(/href="\/wiki\/([^"#:]+)"/g)].map(([, t = ""]) =>
        decodeURIComponent(t).replaceAll("_", " "),
      ),
    ),
  ),
];

/** "More" for an article: those its lead links to. */
export async function* related(fetch: Fetch, { url }: Pick<NewPost, "url">) {
  const title = decodeURIComponent(url.replace(/^.*\/wiki\//, ""));
  const lead = await getJson(
    fetch,
    SOURCE,
    query({ action: "parse", page: title, prop: "text", section: "0" }),
    Lead,
  );
  yield* articles(fetch, leadLinks(lead.parse.text).slice(0, LEAD_LINKS));
}

/** Of `posts`, those whose article is still there under the same title, with a free lead image. */
export async function stillThere(fetch: Fetch, posts: readonly Pick<NewPost, "url">[]) {
  const titles = posts.map(({ url }) => decodeURIComponent(url.replace(/^.*\/wiki\//, "")));
  const still = new Set<string>();
  for await (const p of articles(fetch, titles)) still.add(p.url);
  return still;
}
