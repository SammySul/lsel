// The Cleveland Museum of Art's highlights as posts: CC0 works only, their "did you know" before the museum's own description.

import * as v from "valibot";
import { plain } from "./html.ts";
import { facts } from "./met.ts";
import type { NewPost } from "./posts.ts";
import { type Fetch, getJson, getJsonIfFound } from "./upstream.ts";

const API = "https://openaccess-api.clevelandart.org/api/artworks/";
export const SOURCE = "The Cleveland Museum of Art";
// its highlights are a few hundred, read whole each day
const PAGE = 1000;

const Text = v.nullish(v.string());
const Artwork = v.object({
  title: v.string(),
  url: v.string(),
  share_license_status: v.string(),
  did_you_know: Text,
  description: Text,
  creation_date: Text,
  technique: Text,
  culture: v.nullish(v.array(v.string())),
  creators: v.array(v.object({ description: v.string() })),
  images: v.nullish(v.object({ web: v.nullish(v.object({ url: v.string() })) })),
});
type Artwork = v.InferOutput<typeof Artwork>;
const Search = v.object({ data: v.array(Artwork) });
const FIELDS =
  "title,url,share_license_status,did_you_know,description,creation_date,technique,culture,creators,images";

export function post(w: Artwork): NewPost | undefined {
  const image = w.images?.web?.url;
  if (w.share_license_status !== "CC0" || image === undefined) return undefined;
  const maker = w.creators.map((c) => c.description).join("; ") || (w.culture?.[0] ?? "");
  return {
    source: "cma",
    url: w.url,
    title: w.title,
    text:
      [w.did_you_know, w.description]
        .map((t) => plain(t ?? ""))
        .filter((t) => t !== "")
        .join(" ") || facts([maker, w.creation_date ?? "", w.technique ?? ""]),
    image,
    credit: maker || "Unknown",
    license: "CC0",
  };
}

async function* search(fetch: Fetch, params: Record<string, string>) {
  const q = new URLSearchParams({ cc0: "1", has_image: "1", fields: FIELDS, ...params });
  for (const w of (await getJson(fetch, SOURCE, `${API}?${q}`, Search)).data) {
    const p = post(w);
    if (p !== undefined) yield p;
  }
}

/** Every CC0 highlight with an image not yet kept. */
export async function* highlights(fetch: Fetch, has: (url: string) => boolean) {
  for await (const p of search(fetch, { highlight: "1", limit: `${PAGE}` })) {
    if (!has(p.url)) yield p;
  }
}

const One = v.object({ data: Artwork });
const Kind = v.object({
  data: v.object({
    type: Text,
    department: Text,
    creators: v.array(v.object({ description: v.string() })),
  }),
});
const work = (url: string) => `${API}${url.split("/").at(-1) ?? ""}`;

/** "More" for a work: the artist's other CC0 works, highlights or not; with no named artist, its department's works of its type. */
export async function* related(fetch: Fetch, { url }: Pick<NewPost, "url">) {
  const { data } = await getJson(
    fetch,
    SOURCE,
    `${work(url)}?fields=type,department,creators`,
    Kind,
  );
  // "Thomas Eakins (American, 1844–1916)": its search wants the name alone
  const artist = data.creators[0]?.description.replace(/\s*\(.*$/, "");
  const by =
    artist !== undefined
      ? { artists: artist }
      : data.type && data.department
        ? { type: data.type, department: data.department }
        : undefined;
  if (by === undefined) return;
  for await (const p of search(fetch, { ...by, limit: "20" })) {
    if (p.url !== url) yield p;
  }
}

/** Of `posts`, the works still there, CC0 with an image. */
export async function stillThere(fetch: Fetch, posts: readonly Pick<NewPost, "url">[]) {
  const still = new Set<string>();
  for (const { url } of posts) {
    const w = await getJsonIfFound(fetch, SOURCE, `${work(url)}?fields=${FIELDS}`, One);
    const p = w === undefined ? undefined : post(w.data);
    if (p !== undefined) still.add(p.url);
  }
  return still;
}
