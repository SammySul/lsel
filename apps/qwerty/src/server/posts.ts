// The posts, one row each in SQLite, and the feed dealt from them.

import type { Database } from "bun:sqlite";
import type { Feed, Post, Source } from "../shared/types.ts";
import { deal } from "./shuffle.ts";

export type NewPost = Omit<Post, "id">;

const FRESH_MAX = 50;
const COLUMNS = "id, source, url, title, text, image, credit, license";

export class Posts {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
    db.run(`CREATE TABLE IF NOT EXISTS post (
      id INTEGER PRIMARY KEY, source TEXT NOT NULL, url TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL, text TEXT NOT NULL, image TEXT NOT NULL,
      credit TEXT NOT NULL, license TEXT NOT NULL, added INTEGER NOT NULL,
      checked INTEGER NOT NULL)`);
    db.run("CREATE INDEX IF NOT EXISTS post_checked ON post (source, checked)");
    db.run("CREATE TABLE IF NOT EXISTS done (key TEXT PRIMARY KEY)");
  }

  done(key: string): boolean {
    return this.#db.query("SELECT 1 FROM done WHERE key = ?").get(key) !== null;
  }

  markDone(key: string): void {
    this.#db.query("INSERT OR IGNORE INTO done VALUES (?)").run(key);
  }

  /** False when a post with that url is already kept. */
  add(p: NewPost, added: number): boolean {
    const r = this.#db
      .query("INSERT OR IGNORE INTO post VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(p.source, p.url, p.title, p.text, p.image, p.credit, p.license, added, added);
    return r.changes === 1;
  }

  get(id: number): Post | undefined {
    return this.#byIds([id])[0];
  }

  byUrl(url: string): Post | undefined {
    return (
      (this.#db.query(`SELECT ${COLUMNS} FROM post WHERE url = ?`).get(url) as Post | null) ??
      undefined
    );
  }

  /** How many of `source`'s posts are kept. */
  count(source: Source): number {
    return (
      this.#db.query("SELECT count(*) AS n FROM post WHERE source = ?").get(source) as {
        n: number;
      }
    ).n;
  }

  /** Up to `limit` of `source`'s posts, the longest unchecked first. */
  due(source: Source, limit: number): Post[] {
    return this.#db
      .query(`SELECT ${COLUMNS} FROM post WHERE source = ? ORDER BY checked, id LIMIT ?`)
      .all(source, limit) as Post[];
  }

  /** Marks posts as checked at `now`, and removes those `gone`. */
  checked(ids: readonly number[], gone: readonly number[], now: number): void {
    this.#db.transaction(() => {
      for (const id of ids) this.#db.query("UPDATE post SET checked = ? WHERE id = ?").run(now, id);
      for (const id of gone) this.#db.query("DELETE FROM post WHERE id = ?").run(id);
    })();
  }

  has(url: string): boolean {
    return this.#db.query("SELECT 1 FROM post WHERE url = ?").get(url) !== null;
  }

  /** `count` posts of `seed`'s shuffle from `shown` on; with `since` (ms), the posts added after it too. */
  feed(seed: string, shown: number, count: number, since?: number): Omit<Feed, "now"> {
    const all = this.#db.query("SELECT id, source FROM post").all() as {
      id: number;
      source: Source;
    }[];
    const ids = deal(all, seed).slice(shown, shown + count);
    // the new ones take turns too: a day's fetch adds one source's posts all together
    const added =
      since === undefined
        ? []
        : (this.#db.query("SELECT id, source FROM post WHERE added > ?").all(since) as {
            id: number;
            source: Source;
          }[]);
    const fresh = this.#byIds(deal(added, seed).slice(0, FRESH_MAX));
    return { fresh, posts: this.#byIds(ids) };
  }

  #byIds(ids: readonly number[]): Post[] {
    if (ids.length === 0) return [];
    const rows = this.#db
      .query(`SELECT ${COLUMNS} FROM post WHERE id IN (${ids.map(() => "?").join(", ")})`)
      .all(...ids) as Post[];
    const byId = new Map(rows.map((r) => [r.id, r]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }
}
