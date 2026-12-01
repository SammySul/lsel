// iNaturalist's most-faved research-grade observations as posts: an openly licensed photo under its species' Wikipedia summary.

import * as v from "valibot";
import type { Kept } from "./fetcher.ts";
import { plain } from "./html.ts";
import type { NewPost } from "./posts.ts";
import { chunks, type Fetch, getJson } from "./upstream.ts";

const API = "https://api.inaturalist.org/v2";
export const SOURCE = "iNaturalist";
// the most its observations search gives at once, and how deep its paging goes: the top 10,000
const PAGE = 200;
const PAGES = 50;
// the most taxa one request asks for
const TAXA = 30;

/** The photo licenses kept, as the credit line names them. */
const OPEN: Readonly<Record<string, string>> = {
  cc0: "CC0",
  "cc-by": "CC BY",
  "cc-by-sa": "CC BY-SA",
};

const Observations = v.object({
  results: v.array(
    v.object({
      id: v.number(),
      uri: v.string(),
      user: v.object({ login: v.string(), name: v.nullish(v.string()) }),
      taxon: v.object({
        id: v.number(),
        name: v.string(),
        preferred_common_name: v.nullish(v.string()),
      }),
      photos: v.array(v.object({ url: v.string(), license_code: v.nullable(v.string()) })),
    }),
  ),
});
type Observation = v.InferOutput<typeof Observations>["results"][number];
const Taxa = v.object({
  results: v.array(v.object({ id: v.number(), wikipedia_summary: v.nullish(v.string()) })),
});

// v2 answers only the fields asked for, in its own RISON-like syntax
const OBSERVATION_FIELDS =
  "(id:!t,uri:!t,user:(login:!t,name:!t),taxon:(id:!t,name:!t,preferred_common_name:!t),photos:(url:!t,license_code:!t))";

/** An observation under its species' summary, or nothing: no openly licensed still photo, or no summary. */
export function post(o: Observation, summary: string): NewPost | undefined {
  // about 1 in 10 is a GIF, a few of them animations of up to 17 MB; telling which means downloading each
  const photo = o.photos.find(
    (p) => OPEN[p.license_code ?? ""] !== undefined && !p.url.endsWith(".gif"),
  );
  const text = plain(summary);
  if (photo === undefined || text === "") return undefined;
  return {
    source: "inaturalist",
    url: o.uri,
    title: o.taxon.preferred_common_name || o.taxon.name,
    text,
    // the 1024 px copy; the API names the 75 px one
    image: photo.url.replace(/\/square\.(\w+)$/, "/large.$1"),
    credit: o.user.name || o.user.login,
    license: OPEN[photo.license_code ?? ""] ?? "",
  };
}

/** The top 10,000 by faves, read whole each day as faves keep coming; an observation is asked about once, kept or not. */
export async function* mostFaved(fetch: Fetch, kept: Kept, page = PAGE, pages = PAGES) {
  const summaries = new Map<number, string>();
  for (let n = 1; n <= pages; n++) {
    const q = new URLSearchParams({
      quality_grade: "research",
      photos: "true",
      photo_license: Object.keys(OPEN).join(","),
      order_by: "votes",
      order: "desc",
      per_page: `${page}`,
      page: `${n}`,
      fields: OBSERVATION_FIELDS,
    });
    const r = await getJson(fetch, SOURCE, `${API}/observations?${q}`, Observations);
    const fresh = r.results.filter((o) => !kept.done(`inaturalist:${o.id}`));
    const unknown = [...new Set(fresh.map((o) => o.taxon.id))].filter((id) => !summaries.has(id));
    for (const ids of chunks(unknown, TAXA)) {
      const q = new URLSearchParams({ fields: "(id:!t,wikipedia_summary:!t)" });
      const t = await getJson(fetch, SOURCE, `${API}/taxa/${ids.join(",")}?${q}`, Taxa);
      for (const taxon of t.results) summaries.set(taxon.id, taxon.wikipedia_summary ?? "");
    }
    for (const o of fresh) {
      const p = post(o, summaries.get(o.taxon.id) ?? "");
      if (p !== undefined) yield p;
      kept.markDone(`inaturalist:${o.id}`);
    }
    if (r.results.length < page) break;
  }
}
