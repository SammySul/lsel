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

// about 1 in 10 is a GIF, a few of them animations of up to 17 MB; telling which means downloading each
const openPhoto = (o: Observation) =>
  o.photos.find((p) => OPEN[p.license_code ?? ""] !== undefined && !p.url.endsWith(".gif"));

/** An observation under its species' summary, or nothing: no openly licensed still photo, or no summary. */
export function post(o: Observation, summary: string): NewPost | undefined {
  const photo = openPhoto(o);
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

/** Research-grade observations with an open photo, most faved first. */
const faved = (fetch: Fetch, extra: Record<string, string>) => {
  const q = new URLSearchParams({
    quality_grade: "research",
    photos: "true",
    photo_license: Object.keys(OPEN).join(","),
    order_by: "votes",
    order: "desc",
    fields: OBSERVATION_FIELDS,
    ...extra,
  });
  return getJson(fetch, SOURCE, `${API}/observations?${q}`, Observations);
};

/** Each taxon's Wikipedia summary, into `summaries`, asking only for those not in it yet. */
async function summarize(fetch: Fetch, summaries: Map<number, string>, taxa: readonly number[]) {
  const unknown = [...new Set(taxa)].filter((id) => !summaries.has(id));
  for (const ids of chunks(unknown, TAXA)) {
    const q = new URLSearchParams({ fields: "(id:!t,wikipedia_summary:!t)" });
    const t = await getJson(fetch, SOURCE, `${API}/taxa/${ids.join(",")}?${q}`, Taxa);
    for (const taxon of t.results) summaries.set(taxon.id, taxon.wikipedia_summary ?? "");
  }
}

/** The top 10,000 by faves, read whole each day as faves keep coming; an observation is asked about once, kept or not. */
export async function* mostFaved(fetch: Fetch, kept: Kept, page = PAGE, pages = PAGES) {
  const summaries = new Map<number, string>();
  for (let n = 1; n <= pages; n++) {
    const r = await faved(fetch, { per_page: `${page}`, page: `${n}` });
    const fresh = r.results.filter((o) => !kept.done(`inaturalist:${o.id}`));
    await summarize(
      fetch,
      summaries,
      fresh.map((o) => o.taxon.id),
    );
    for (const o of fresh) {
      const p = post(o, summaries.get(o.taxon.id) ?? "");
      if (p !== undefined) yield p;
      kept.markDone(`inaturalist:${o.id}`);
    }
    if (r.results.length < page) break;
  }
}

const Taxon = v.object({ results: v.array(v.object({ taxon: v.object({ id: v.number() }) })) });
const Ancestors = v.object({
  results: v.array(
    v.object({ ancestors: v.optional(v.array(v.object({ id: v.number(), rank: v.string() }))) }),
  ),
});

/** "More" for an observation: its family's most faved, one per species, its own species left out. */
export async function* related(fetch: Fetch, { url }: Pick<NewPost, "url">) {
  const id = url.split("/").at(-1) ?? "";
  const q = new URLSearchParams({ id, fields: "(taxon:(id:!t))" });
  const obs = await getJson(fetch, SOURCE, `${API}/observations?${q}`, Taxon);
  const taxon = obs.results[0]?.taxon.id;
  if (taxon === undefined) return;
  const fields = new URLSearchParams({ fields: "(ancestors:(id:!t,rank:!t))" });
  const t = await getJson(fetch, SOURCE, `${API}/taxa/${taxon}?${fields}`, Ancestors);
  const family = t.results[0]?.ancestors?.find((a) => a.rank === "family");
  if (family === undefined) return;
  const r = await faved(fetch, { taxon_id: `${family.id}`, per_page: `${TAXA}` });
  const seen = new Set([taxon]);
  const others = r.results.filter((o) => !seen.has(o.taxon.id) && seen.add(o.taxon.id));
  const summaries = new Map<number, string>();
  await summarize(
    fetch,
    summaries,
    others.map((o) => o.taxon.id),
  );
  for (const o of others) {
    const p = post(o, summaries.get(o.taxon.id) ?? "");
    if (p !== undefined) yield p;
  }
}

/** Of `posts`, the observations still there with an openly licensed still photo. */
export async function stillThere(fetch: Fetch, posts: readonly Pick<NewPost, "url">[]) {
  const still = new Set<string>();
  for (const run of chunks(posts, PAGE)) {
    const id = run.map(({ url }) => url.split("/").at(-1)).join(",");
    const q = new URLSearchParams({ id, per_page: `${PAGE}`, fields: OBSERVATION_FIELDS });
    const r = await getJson(fetch, SOURCE, `${API}/observations?${q}`, Observations);
    for (const o of r.results) if (openPhoto(o) !== undefined) still.add(o.uri);
  }
  return still;
}
