// Wikipedia's "Did you know" hooks as posts, read from its monthly archive pages, each under its article's free lead image.

import * as v from "valibot";
import type { Kept } from "./fetcher.ts";
import type { NewPost } from "./posts.ts";
import { chunks, type Fetch, getJson } from "./upstream.ts";
import { freeImages, pageUrl, query, SOURCE } from "./wikipedia.ts";

/** How far back the first fetch reads, in months. */
export const BACKFILL_MONTHS = 60;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const ARCHIVE = "Wikipedia:Did_you_know_archive";

// a month's archive page exists only once its first hooks are archived
const Parsed = v.union([
  v.object({ parse: v.object({ text: v.string() }) }),
  v.object({ error: v.object({ code: v.literal("missingtitle") }) }),
]);
const Renames = v.optional(v.array(v.object({ from: v.string(), to: v.string() })), []);
const Images = v.object({
  query: v.object({
    normalized: Renames,
    redirects: Renames,
    pages: v.array(v.object({ title: v.string(), pageimage: v.optional(v.string()) })),
  }),
});

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  nbsp: " ",
};
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, e: string) => {
    if (e.startsWith("#x") || e.startsWith("#X"))
      return String.fromCodePoint(parseInt(e.slice(2), 16));
    if (e.startsWith("#")) return String.fromCodePoint(Number(e.slice(1)));
    return ENTITIES[e] ?? whole;
  });

export interface Hook {
  /** The article its first bold link names. */
  readonly title: string;
  readonly text: string;
}

/** The hooks on a rendered archive page, as "Did you know that …?". */
export function hooks(html: string): Hook[] {
  const out: Hook[] = [];
  for (const [, li = ""] of html.matchAll(/<li>([\s\S]*?)<\/li>/g)) {
    const bold = li.match(/<b><a href="\/wiki\/[^"]*" title="([^"]+)"/);
    const text = decode(li.replace(/<[^>]+>/g, ""))
      // "(pictured)" points at the main page's picture, not the article's
      .replace(/\s*\([^()]*pictured[^()]*\)/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (bold?.[1] === undefined || !text.startsWith("... that")) continue;
    out.push({ title: decode(bold[1]), text: `Did you know${text.slice(3)}` });
  }
  return out;
}

/** This month's page (always reread) and the past months not yet read for good. */
export function archivePages(now: Date): { page: string; final: boolean }[] {
  const pages = [{ page: ARCHIVE, final: false }];
  for (let i = 0; i < BACKFILL_MONTHS; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    pages.push({
      page: `${ARCHIVE}/${d.getUTCFullYear()}/${MONTHS[d.getUTCMonth()]}`,
      final: i > 0,
    });
  }
  return pages;
}

export async function* didYouKnow(fetch: Fetch, kept: Kept, now: Date) {
  for (const { page, final } of archivePages(now)) {
    if (final && kept.done(page)) continue;
    const r = await getJson(fetch, SOURCE, query({ action: "parse", page, prop: "text" }), Parsed);
    if ("parse" in r) {
      const fresh = hooks(r.parse.text).filter((h) => !kept.has(pageUrl(h.title)));
      for (const run of chunks(fresh, 50)) {
        const titles = run.map((h) => h.title).join("|");
        const q = await getJson(
          fetch,
          SOURCE,
          query({ action: "query", prop: "pageimages", piprop: "name", redirects: "1", titles }),
          Images,
        );
        const renamed = new Map(
          [...q.query.normalized, ...q.query.redirects].map((r) => [r.from, r.to]),
        );
        const resolve = (t: string) => {
          const n = renamed.get(t) ?? t;
          return renamed.get(n) ?? n;
        };
        const pageImage = new Map(q.query.pages.map((p) => [p.title, p.pageimage]));
        const images = await freeImages(
          fetch,
          [...pageImage.values()].flatMap((f) => f ?? []),
        );
        for (const h of run) {
          const title = resolve(h.title);
          const image = images.get(pageImage.get(title)?.replaceAll("_", " ") ?? "");
          if (image === undefined) continue;
          yield {
            source: "wikipedia",
            url: pageUrl(title),
            title,
            text: h.text,
            ...image,
          } satisfies NewPost;
        }
      }
    }
    if (final) kept.markDone(page);
  }
}
