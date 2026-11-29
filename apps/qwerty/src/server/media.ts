// Images through our own server (the CSP allows only 'self'), each fetched once and kept on disk.

import type { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { respond, text } from "@sammysul/lsel/server";
import { type Fetch, USER_AGENT } from "./upstream.ts";

// only the sources' image hosts: anything wider makes an open proxy
export const MEDIA_HOSTS: ReadonlySet<string> = new Set([
  "upload.wikimedia.org",
  "thumb.wikimedia.org",
]);
const MAX_BYTES = 20 * 1024 * 1024;

interface Kept {
  file: string;
  type: string;
}

export class Media {
  readonly #db: Database;
  readonly #dir: string;
  readonly #fetch: Fetch;
  readonly #loading = new Map<string, Promise<Kept | Response>>();

  constructor(db: Database, dir: string, fetch: Fetch) {
    this.#db = db;
    this.#dir = dir;
    this.#fetch = fetch;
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
    if (url.protocol !== "https:" || !MEDIA_HOSTS.has(url.hostname)) {
      return text("not an image host qwerty uses", 400);
    }
    const kept = this.#db
      .query("SELECT file, type FROM media WHERE url = ?")
      .get(url.href) as Kept | null;
    let got: Kept | Response;
    if (kept !== null) {
      this.#db.query("UPDATE media SET used = ? WHERE url = ?").run(now, url.href);
      got = kept;
    } else {
      // readers swiping onto the same new post share one download
      let loading = this.#loading.get(url.href);
      if (loading === undefined) {
        loading = this.#download(url, now).finally(() => this.#loading.delete(url.href));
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

  async #download(url: URL, now: number): Promise<Kept | Response> {
    const res = await this.#fetch(url, { headers: { "User-Agent": USER_AGENT } }).catch(() => null);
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
    return { file, type };
  }
}
