// Calls the server's API; getJson turns a failure into a message for the screen.

import { getJson } from "@sammysul/lsel";
import type { Feed } from "../../shared/types.ts";

export const fetchFeed = (signal: AbortSignal, seed: string, shown: number) =>
  getJson<Feed>(`/api/feed?seed=${seed}&shown=${shown}`, signal, "qwerty");
