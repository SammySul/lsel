// The page's one endpoint: the projects, newest release first, the dates asked of Forgejo at most once an hour.

import { json, type Routes } from "@sammysul/lsel/server";
import { byRelease, type Listed, projects } from "../shared/projects.ts";
import { type Fetch, latest } from "./releases.ts";

const HOUR = 60 * 60 * 1000;
// after a failure, Forgejo is asked again this much later, not on every visit
const RETRY = 5 * 60 * 1000;

export function api(fetch: Fetch, now: () => number = Date.now, page?: number): Routes {
  let kept: { at: number; listed: Listed[] } | undefined;
  let asking: Promise<Listed[]> | undefined;
  const ask = async () => {
    const dates = await latest(
      fetch,
      projects.map((p) => p.name),
      page,
    );
    const listed = byRelease(
      projects.map((p) => {
        const released = dates.get(p.name);
        return released === undefined ? p : { ...p, released };
      }),
    );
    kept = { at: now(), listed };
    return listed;
  };
  return async (_req, url) => {
    if (url.pathname !== "/api/projects") return undefined;
    if (kept !== undefined && now() - kept.at < HOUR) return json(kept.listed);
    asking ??= ask().finally(() => (asking = undefined));
    try {
      return json(await asking);
    } catch (e) {
      // Forgejo down: the last order known, else the hand-kept one
      console.error(`releases: ${e instanceof Error ? e.message : e}`);
      kept = { at: now() - HOUR + RETRY, listed: kept?.listed ?? [...projects] };
      return json(kept.listed);
    }
  };
}
