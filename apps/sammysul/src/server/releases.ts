// Each project's latest release date, from Forgejo's public list of lsel's releases, newest first.

import * as v from "valibot";

export type Fetch = (input: string) => Promise<Response>;

export const RELEASES = "https://git.sammysul.com/api/v1/repos/SammySul/lsel/releases";
// the most Forgejo gives at once
const PAGE = 50;
// a project released fewer than this many pages ago is found; older ones list without a date
const PAGES = 10;

const Releases = v.array(v.object({ tag_name: v.string(), published_at: v.string() }));

/** `name` → its newest release's date, for the `names` that have one. */
export async function latest(
  fetch: Fetch,
  names: readonly string[],
  page = PAGE,
): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  for (let n = 1; n <= PAGES && found.size < names.length; n++) {
    const res = await fetch(`${RELEASES}?limit=${page}&page=${n}`);
    if (!res.ok) throw new Error(`Forgejo did not answer: HTTP ${res.status}`);
    const list = v.parse(Releases, await res.json());
    for (const r of list) {
      const name = r.tag_name.replace(/-v\d[^-]*$/, "");
      if (names.includes(name) && !found.has(name)) found.set(name, r.published_at);
    }
    if (list.length < page) break;
  }
  return found;
}
