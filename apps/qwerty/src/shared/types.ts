// What the server sends the page: posts, and the feed that deals them.

export const SOURCES = ["wikipedia", "commons", "met", "aic", "nasa", "inaturalist"] as const;
export type Source = (typeof SOURCES)[number];

export interface Post {
  readonly id: number;
  readonly source: Source;
  /** The source's own page for it, which "copy link" copies. */
  readonly url: string;
  readonly title: string;
  /** The source's own words, never rewritten. */
  readonly text: string;
  readonly image: string;
  /** Who made it, as the license asks to name them. */
  readonly credit: string;
  readonly license: string;
}

export interface Feed {
  /** Posts added since the reader's last visit, newest first; only when the request names `since`. */
  readonly fresh: readonly Post[];
  /** The next posts of the reader's shuffle, from `shown` on. */
  readonly posts: readonly Post[];
}
