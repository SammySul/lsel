// What the server sends the page: posts, and the feed that deals them.

/** Posts of the shuffle per answer; a shorter answer means the shuffle is done. */
export const PAGE = 10;

export const SOURCES = [
  "wikipedia",
  "commons",
  "met",
  "aic",
  "cma",
  "nasa",
  "earth",
  "inaturalist",
] as const;
export type Source = (typeof SOURCES)[number];

/** Each source as the credit line names it, and the license of its words where they aren't public domain. */
export const SOURCE_NAMES: Readonly<Record<Source, { name: string; text?: string }>> = {
  wikipedia: { name: "Wikipedia", text: "CC BY-SA 4.0" },
  commons: { name: "Wikimedia Commons", text: "CC BY-SA 4.0" },
  met: { name: "The Met" },
  aic: { name: "Art Institute of Chicago", text: "CC BY 4.0" },
  cma: { name: "The Cleveland Museum of Art" },
  nasa: { name: "NASA APOD" },
  earth: { name: "NASA Earth Observatory" },
  inaturalist: { name: "iNaturalist", text: "text from Wikipedia, CC BY-SA 4.0" },
};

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

/** Posts related to one, asked of its source on demand; the page asks again while `pending`. */
export interface More {
  readonly posts: readonly Post[];
  readonly pending: boolean;
  /** The source failed: what it said, for the screen. */
  readonly error?: string;
}

export interface Feed {
  /** Posts added since the reader's last visit, sources taking turns as in the shuffle; only when the request names `since`. */
  readonly fresh: readonly Post[];
  /** The next posts of the reader's shuffle, from `shown` on. */
  readonly posts: readonly Post[];
  /** The server's clock, which the page sends back as `since` on its next visit. */
  readonly now: number;
}
