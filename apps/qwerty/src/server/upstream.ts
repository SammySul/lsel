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
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } }).catch((e: unknown) => {
    throw new UpstreamError(source, "unavailable", String(e));
  });
  if (!res.ok) throw new UpstreamError(source, "unavailable", `HTTP ${res.status}`);
  const r = v.safeParse(schema, await res.json());
  if (!r.success) throw new UpstreamError(source, "changed", v.summarize(r.issues));
  return r.output;
}

/** `xs` in runs of `size`. */
export const chunks = <T>(xs: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(xs.length / size) }, (_, i) => xs.slice(i * size, (i + 1) * size));
