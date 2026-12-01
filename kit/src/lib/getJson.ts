// Reads an app's own API, turning each way it can fail into a sentence for the screen.

import { untrack } from "svelte";
import { begin } from "./activity.svelte.ts";

/** GETs `path` as JSON; fails with the server's `{ error }`, or names `who` when it can't be reached or says nothing. An abort is rethrown as is. */
export async function getJson<T>(path: string, signal: AbortSignal, who: string): Promise<T> {
  // the header's prompt types the request itself; untracked, as a resource calls this inside its effect
  const end = untrack(() => begin(`GET ${path}`));
  let res: Response;
  let body: { error?: unknown };
  try {
    res = await fetch(path, { signal });
    body = (await res.json().catch(() => ({}))) as { error?: unknown };
  } catch (e) {
    if (signal.aborted) throw e;
    throw new Error(`${who} could not be reached`);
  } finally {
    end();
  }
  if (!res.ok) {
    throw new Error(typeof body.error === "string" ? body.error : `${who} answered ${res.status}`);
  }
  return body as T;
}
