// Asking a source: one error class for every source's failures, and JSON checked at the edge.

import * as v from "valibot";

export type Fetch = (input: string | URL, init?: RequestInit) => Promise<Response>;

// Wikimedia refuses requests without a User-Agent naming the client and a contact.
export const USER_AGENT = "qwerty/0.1 (https://qwerty.sammysul.com)";

export class UpstreamError extends Error {
  constructor(
    readonly source: string,
    readonly kind: "unavailable" | "changed",
    detail: string,
  ) {
    super(`${source} ${kind === "unavailable" ? "did not answer" : "changed shape"}: ${detail}`);
  }
}

export async function getJson<S extends v.GenericSchema>(
  fetch: Fetch,
  source: string,
  url: string | URL,
  schema: S,
): Promise<v.InferOutput<S>> {
  const found = await getJsonIfFound(fetch, source, url, schema);
  if (found === undefined) throw new UpstreamError(source, "unavailable", "HTTP 404");
  return found;
}

/** As getJson, but a 404 is nothing rather than a failure: one object gone from a list. */
export async function getJsonIfFound<S extends v.GenericSchema>(
  fetch: Fetch,
  source: string,
  url: string | URL,
  schema: S,
): Promise<v.InferOutput<S> | undefined> {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } }).catch((e: unknown) => {
    throw new UpstreamError(source, "unavailable", String(e));
  });
  if (res.status === 404) return undefined;
  if (!res.ok) throw new UpstreamError(source, "unavailable", `HTTP ${res.status}`);
  const r = v.safeParse(schema, await res.json());
  if (!r.success) throw new UpstreamError(source, "changed", v.summarize(r.issues));
  return r.output;
}

/** Wikimedia's etiquette: one request at a time, `gap` ms apart; on 429 or 503, wait as Retry-After says (5 s, doubling, without it). */
export function polite(
  fetch: Fetch,
  gap: number,
  sleep: (ms: number) => Promise<void> = Bun.sleep,
  tries = 4,
): Fetch {
  let queue: Promise<unknown> = Promise.resolve();
  const once: Fetch = async (input, init) => {
    for (let i = 0; ; i++) {
      const res = await fetch(input, init);
      if ((res.status !== 429 && res.status !== 503) || i === tries - 1) return res;
      const after = Number(res.headers.get("Retry-After"));
      await sleep(after > 0 ? Math.min(after, 120) * 1000 : 5000 * 2 ** i);
    }
  };
  return (input, init) => {
    const turn = queue.then(() => once(input, init));
    queue = turn.catch(() => undefined).then(() => sleep(gap));
    return turn;
  };
}

/** `fetch` sending `headers` too on every request. */
export const withHeaders =
  (fetch: Fetch, headers: Record<string, string>): Fetch =>
  (input, init) =>
    fetch(input, {
      ...init,
      headers: { ...Object.fromEntries(new Headers(init?.headers)), ...headers },
    });

/** `xs` in runs of `size`. */
export const chunks = <T>(xs: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(xs.length / size) }, (_, i) => xs.slice(i * size, (i + 1) * size));
