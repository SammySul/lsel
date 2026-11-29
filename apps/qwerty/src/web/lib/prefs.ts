// The reader's place in the feed, kept in the browser, as there are no accounts.

import { persisted } from "@sammysul/lsel";
import * as v from "valibot";

export const newSeed = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => (b % 36).toString(36)).join("");

const Place = v.object({
  /** Fixes the shuffle; the server deals the same one for it every time. */
  seed: v.pipe(v.string(), v.regex(/^[a-z0-9]{8,32}$/)),
  /** How many of the shuffle's posts come before the one the reader got to. */
  shown: v.pipe(v.number(), v.integer(), v.minValue(0)),
  /** The server's clock at the last visit: posts added since then open the next one. */
  since: v.optional(v.number()),
});

export const place = persisted("qwerty:place", Place, { seed: newSeed(), shown: 0 });
