// The Met's highlights as posts: public-domain objects only, their text the museum's own facts, as it writes no descriptions.

import * as v from "valibot";
import type { Kept } from "./fetcher.ts";
import type { NewPost } from "./posts.ts";
import { type Fetch, getJson, getJsonIfFound } from "./upstream.ts";

const API = "https://collectionapi.metmuseum.org/public/collection";
export const SOURCE = "The Met";
// the most v1.1's search gives at once
const PAGE = 500;

const Search = v.object({ total: v.number(), objectIDs: v.nullable(v.array(v.number())) });
const Thing = v.object({
  objectID: v.number(),
  isPublicDomain: v.boolean(),
  primaryImageSmall: v.string(),
  objectURL: v.string(),
  title: v.string(),
  department: v.string(),
  artistDisplayName: v.string(),
  artistDisplayBio: v.string(),
  culture: v.string(),
  objectDate: v.string(),
  medium: v.string(),
});

/** A museum's fields as sentences, the empty ones left out: "Cecilia Beaux (American). 1894. Oil on canvas." */
export const facts = (fields: readonly string[]) =>
  fields
    .map((f) => f.trim())
    .filter((f) => f !== "")
    .map((f) => (/[.!?]$/.test(f) ? f : `${f}.`))
    .join(" ");

type Thing = v.InferOutput<typeof Thing>;

export function post(t: Thing): NewPost | undefined {
  if (!t.isPublicDomain || t.primaryImageSmall === "" || t.title === "") return undefined;
  const maker = t.artistDisplayName || t.culture;
  const bio = t.artistDisplayName && t.artistDisplayBio ? ` (${t.artistDisplayBio})` : "";
  return {
    source: "met",
    url: t.objectURL,
    title: t.title,
    text: facts([`${maker}${bio}`, t.objectDate, t.medium]),
    image: t.primaryImageSmall,
    credit: maker || "Unknown",
    license: "Public domain",
  };
}

/** The highlights with images; an object is asked about once, kept or not. */
export async function* highlights(fetch: Fetch, kept: Kept, page = PAGE) {
  const ids: number[] = [];
  for (let offset = 0; ; offset += page) {
    const q = {
      isHighlight: "true",
      hasImages: "true",
      q: "*",
      offset: `${offset}`,
      limit: `${page}`,
    };
    const r = await getJson(fetch, SOURCE, `${API}/v1.1/search?${new URLSearchParams(q)}`, Search);
    ids.push(...(r.objectIDs ?? []));
    if (offset + page >= r.total) break;
  }
  for (const id of ids) {
    const key = `met:${id}`;
    if (kept.done(key)) continue;
    const thing = await getJsonIfFound(fetch, SOURCE, `${API}/v1/objects/${id}`, Thing);
    const p = thing === undefined ? undefined : post(thing);
    if (p !== undefined) yield p;
    kept.markDone(key);
  }
}

const Departments = v.object({
  departments: v.array(v.object({ departmentId: v.number(), displayName: v.string() })),
});
// objects asked about per "more": at a second each, enough for a few public-domain ones
const ASK = 12;

/** "More" for an object: others by its maker (or culture), then its department's highlights. */
export async function* related(fetch: Fetch, { url }: Pick<NewPost, "url">) {
  const id = Number(url.split("/").at(-1));
  const thing = await getJsonIfFound(fetch, SOURCE, `${API}/v1/objects/${id}`, Thing);
  if (thing === undefined) return;
  const search = async (q: Record<string, string>) => {
    const params = new URLSearchParams({ hasImages: "true", limit: `${ASK}`, ...q });
    const r = await getJson(fetch, SOURCE, `${API}/v1.1/search?${params}`, Search);
    return (r.objectIDs ?? []).filter((other) => other !== id);
  };
  const ask = async function* (ids: readonly number[], keep: (t: Thing) => boolean) {
    for (const other of ids) {
      const t = await getJsonIfFound(fetch, SOURCE, `${API}/v1/objects/${other}`, Thing);
      const p = t !== undefined && keep(t) ? post(t) : undefined;
      if (p !== undefined) yield p;
    }
  };
  const maker = thing.artistDisplayName || thing.culture;
  if (maker !== "") {
    // the search matches the name anywhere in an object's text; the maker must be it
    const ids = await search({ artistOrCulture: "true", q: maker });
    yield* ask(ids, (t) => (t.artistDisplayName || t.culture) === maker);
  }
  const departments = await getJson(fetch, SOURCE, `${API}/v1/departments`, Departments);
  const department = departments.departments.find((d) => d.displayName === thing.department);
  if (department === undefined) return;
  const q = { departmentId: `${department.departmentId}`, isHighlight: "true", q: "*" };
  yield* ask(await search(q), () => true);
}

/** Of `posts`, the objects still there, public domain with an image; one request each. */
export async function stillThere(fetch: Fetch, posts: readonly Pick<NewPost, "url">[]) {
  const still = new Set<string>();
  for (const { url } of posts) {
    const id = url.split("/").at(-1);
    const t = await getJsonIfFound(fetch, SOURCE, `${API}/v1/objects/${id}`, Thing);
    const p = t === undefined ? undefined : post(t);
    if (p !== undefined) still.add(p.url);
  }
  return still;
}
