# Decisions

## The first version (2026-12-01)

- **Things, not takes.** Only each source's own best-of picks, open licenses
  only: Wikipedia's featured articles and "Did you know" hooks, Commons'
  featured pictures, The Met's highlights and the Art Institute's boosted
  works (public domain only), NASA's Astronomy Picture of the Day, and
  iNaturalist's most-faved research-grade observations. No posts by the
  public, no comments, no counts. Left out: "On this day", trending, "In the
  news", rover photos, YouTube, RSS, Reddit, the museums' full collections.
- **The sources speak.** A post is the source's image and its own words, cut
  at a sentence end to fit three lines; no model writes anything. The Met
  writes no descriptions, so its text is the maker, date and medium;
  iNaturalist's is the species' Wikipedia summary.
- **No algorithm, no accounts.** One seeded shuffle, the sources taking turns
  (the two museums share a turn); the browser keeps only the seed, how many
  posts it has shown and its last visit. Posts added since come first. Posts
  added or removed mid-way may cause a rare repeat or skip.
- **NASA-credited pictures only** (Sammy's call, Dec 1, 2026). APOD's credits,
  migrated to science.nasa.gov, hide "Copyright" inside the text and name lone
  photographers; APOD says only NASA's images are public domain. About 4,000
  of 11,500 days.
- **iNaturalist's top 10,000**: its API pages no deeper, and a deeper pool
  would be a weaker one. GIFs are left out (some are 17 MB animations).
- **More is a rabbit hole**: the second `Enter` asks the post's source for up
  to five related posts, put next as they arrive, under a trail; `Esc` steps
  back. They're kept like any other, so the pool grows where readers dig.
  NASA's related posts come from APOD's own search rather than NASA's image
  library, so they keep the same shape and license rule.
- **The feed never waits on a source**: a daily job fetches; reading only reads
  the store. Images are fetched on first view and kept on disk (5 GB, the least
  recently viewed evicted); zoom shows that same 1280 px copy, not the
  original.
- **A rolling recheck** asks about a 30th of each source's posts a day and
  removes what the source no longer has as an open post. A source that fails,
  or drops more than half at once (more likely a changed shape than a purge),
  removes nothing.
