// The Art Institute of Chicago's boosted works as posts: public domain only, under the museum's own description.

import * as v from "valibot";
import { plain } from "./html.ts";
import { facts } from "./met.ts";
import type { NewPost } from "./posts.ts";
import { chunks, type Fetch, getJson, USER_AGENT, withHeaders } from "./upstream.ts";

const API = "https://api.artic.edu/api/v1/artworks/search";
const IIIF = "https://www.artic.edu/iiif/2";
export const SOURCE = "The Art Institute of Chicago";
// the most its search gives at once
const PAGE = 100;

/** Its API and image server answer scripts with a Cloudflare challenge unless they send this. */
export const aicFetch = (fetch: Fetch) => withHeaders(fetch, { "AIC-User-Agent": USER_AGENT });

const Text = v.nullable(v.string());
const Search = v.object({
  pagination: v.object({ total_pages: v.number() }),
  data: v.array(
    v.object({
      id: v.number(),
      title: v.string(),
      artist_display: Text,
      date_display: Text,
      medium_display: Text,
      description: Text,
      short_description: Text,
      image_id: Text,
      is_public_domain: v.boolean(),
    }),
  ),
});
type Work = v.InferOutput<typeof Search>["data"][number];

export function post(w: Work): NewPost | undefined {
  if (!w.is_public_domain || !w.image_id) return undefined;
  const maker = w.artist_display?.replaceAll("\n", ", ") ?? "";
  return {
    source: "aic",
    url: `https://www.artic.edu/artworks/${w.id}`,
    title: w.title,
    text:
      plain(w.description ?? "") ||
      plain(w.short_description ?? "") ||
      facts([maker, w.date_display ?? "", w.medium_display ?? ""]),
    // 843 px wide is the size its image server keeps ready
    image: `${IIIF}/${w.image_id}/full/843,/0/default.jpg`,
    credit: maker || "Unknown",
    license: "Public domain",
  };
}

const FIELDS =
  "id,title,artist_display,date_display,medium_display,description,short_description,image_id,is_public_domain";

/** Every boosted public-domain work not yet kept; a few hundred, so read whole each day. */
export async function* boosted(fetch: Fetch, has: (url: string) => boolean, page = PAGE) {
  for (let n = 1; ; n++) {
    const q = new URLSearchParams({
      "query[bool][must][0][term][is_boosted]": "true",
      "query[bool][must][1][term][is_public_domain]": "true",
      fields: FIELDS,
      limit: `${page}`,
      page: `${n}`,
    });
    const r = await getJson(fetch, SOURCE, `${API}?${q}`, Search);
    for (const w of r.data) {
      const p = post(w);
      if (p !== undefined && !has(p.url)) yield p;
    }
    if (n >= r.pagination.total_pages) break;
  }
}

const Artwork = v.object({ data: v.object({ artist_id: v.nullable(v.number()) }) });

/** "More" for a work: the artist's other public-domain works, boosted or not. */
export async function* related(fetch: Fetch, { url }: Pick<NewPost, "url">) {
  const id = url.split("/").at(-1) ?? "";
  const work = await getJson(
    fetch,
    SOURCE,
    `${API.replace(/search$/, id)}?fields=artist_id`,
    Artwork,
  );
  if (work.data.artist_id === null) return;
  const q = new URLSearchParams({
    "query[bool][must][0][term][artist_id]": `${work.data.artist_id}`,
    "query[bool][must][1][term][is_public_domain]": "true",
    fields: FIELDS,
    limit: "20",
  });
  const r = await getJson(fetch, SOURCE, `${API}?${q}`, Search);
  for (const w of r.data) {
    const p = post(w);
    if (p !== undefined && p.url !== url) yield p;
  }
}

const Works = v.object({ data: Search.entries.data });

/** Of `posts`, the works still there, public domain with an image. */
export async function stillThere(fetch: Fetch, posts: readonly Pick<NewPost, "url">[]) {
  const still = new Set<string>();
  for (const run of chunks(posts, PAGE)) {
    const ids = run.map(({ url }) => url.split("/").at(-1)).join(",");
    const q = new URLSearchParams({ ids, fields: FIELDS, limit: `${PAGE}` });
    const r = await getJson(fetch, SOURCE, `${API.replace(/\/search$/, "")}?${q}`, Works);
    for (const w of r.data) {
      const p = post(w);
      if (p !== undefined) still.add(p.url);
    }
  }
  return still;
}
