// Images through our own server (the CSP allows only 'self'), each fetched once and kept on disk.

import type { Database } from "bun:sqlite";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { respond, text } from "@sammysul/lsel/server";
import { type Fetch, USER_AGENT } from "./upstream.ts";

const MAX_BYTES = 20 * 1024 * 1024;
/** What the kept images may take on disk; over it, the least recently viewed go. */
export const CAP_BYTES = 5 * 1024 ** 3;
// eviction goes this far under the cap, so the next few downloads don't each evict again
const EVICT_TO = 0.9;

interface Kept {
  file: string;
  type: string;
}

export class Media {
  readonly #db: Database;
  readonly #dir: string;
  readonly #hosts: ReadonlyMap<string, Fetch>;
  readonly #cap: number;
  readonly #loading = new Map<string, Promise<Kept | Response>>();

  /** `hosts`: the sources' image hosts, each with the fetch that asks it; anything wider makes an open proxy. */
  constructor(db: Database, dir: string, hosts: ReadonlyMap<string, Fetch>, cap = CAP_BYTES) {
    this.#db = db;
    this.#dir = dir;
    this.#hosts = hosts;
    this.#cap = cap;
    mkdirSync(dir, { recursive: true });
    db.run(`CREATE TABLE IF NOT EXISTS media (
      url TEXT PRIMARY KEY, file TEXT NOT NULL, type TEXT NOT NULL,
      bytes INTEGER NOT NULL, used INTEGER NOT NULL)`);
  }

  async get(raw: string, now: number): Promise<Response> {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      return text("not an image url", 400);
    }
    const fetch = this.#hosts.get(url.hostname);
    if (url.protocol !== "https:" || fetch === undefined) {
      return text("not an image host qwerty uses", 400);
    }
    let kept = this.#db
      .query("SELECT file, type FROM media WHERE url = ?")
      .get(url.href) as Kept | null;
    // a file gone from disk (the folder cleared by hand) is fetched again, not an error for good
    if (kept !== null && !(await Bun.file(join(this.#dir, kept.file)).exists())) {
      this.#db.query("DELETE FROM media WHERE url = ?").run(url.href);
      kept = null;
    }
    let got: Kept | Response;
    if (kept !== null) {
      this.#db.query("UPDATE media SET used = ? WHERE url = ?").run(now, url.href);
      got = kept;
    } else {
      // readers swiping onto the same new post share one download
      let loading = this.#loading.get(url.href);
      if (loading === undefined) {
        loading = this.#download(fetch, url, now).finally(() => this.#loading.delete(url.href));
        this.#loading.set(url.href, loading);
      }
      got = await loading;
    }
    if (got instanceof Response) return got;
    return respond(Bun.file(join(this.#dir, got.file)), 200, {
      "Content-Type": got.type,
      "Cache-Control": "public, max-age=31536000, immutable",
    });
  }

  async #download(fetch: Fetch, url: URL, now: number): Promise<Kept | Response> {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } }).catch(() => null);
    if (res === null || !res.ok) return text(`${url.hostname} did not send the image`, 502);
    const type = res.headers.get("Content-Type") ?? "";
    if (!type.startsWith("image/")) return text(`${url.hostname} sent no image`, 502);
    const body = await res.arrayBuffer();
    if (body.byteLength > MAX_BYTES) return text("the image is too large", 502);
    const file = Bun.hash.wyhash(url.href).toString(16);
    await Bun.write(join(this.#dir, file), body);
    this.#db
      .query("INSERT OR REPLACE INTO media VALUES (?, ?, ?, ?, ?)")
      .run(url.href, file, type, body.byteLength, now);
    this.#evict(url.href);
    return { file, type };
  }

  /** Over the cap, the least recently viewed images go, never `keep`. */
  #evict(keep: string): void {
    let total = (
      this.#db.query("SELECT coalesce(sum(bytes), 0) AS n FROM media").get() as { n: number }
    ).n;
    if (total <= this.#cap) return;
    const oldest = this.#db
      .query("SELECT url, file, bytes FROM media WHERE url != ? ORDER BY used")
      .all(keep) as { url: string; file: string; bytes: number }[];
    for (const { url, file, bytes } of oldest) {
      if (total <= this.#cap * EVICT_TO) break;
      rmSync(join(this.#dir, file), { force: true });
      this.#db.query("DELETE FROM media WHERE url = ?").run(url);
      total -= bytes;
    }
  }
}
