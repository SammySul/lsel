# qwerty

Shared rules come from lsel's `CLAUDE.md`; this file holds only this project's
traps. The why behind the design: `docs/decisions.md`.

- **APOD's own API is dead** (`api.nasa.gov/planetary/apod` answers every date
  with a placeholder since the archive moved, checked Dec 1, 2026). Read
  science.nasa.gov's WordPress, `wp/v2/image-article?categories=22766`, with
  `_envelope` for the page count; a page of 100 takes about 10 s.
- **The Earth Observatory is plain `posts` with `science-org=22453`** (Image
  of the Day) on the same WordPress as APOD, not a category: the category
  `earth-observatory` also holds its feature articles. It answers at about
  0.6 s a post whatever the page size (a page of 100 is a minute; the first
  full read about 95 minutes): give a test fetch no timeout under that.
- **The Met's bot wall blocks well under its stated 80 requests a second**: 10
  a second was refused after 77. Keep its queue at one a second; a full read
  of the highlights is 44 minutes. `v1/search` was retired Oct 1, 2026: use
  `v1.1/search` (`offset`, `limit` ≤ 500).
- **The Art Institute's API and image server need `AIC-User-Agent`**, or
  Cloudflare answers 403: go through `aicFetch`.
- **Commons' featured category dates a file by when it last joined**, which a
  re-add resets: it can't tell new from old, so a daily run reads the last 30
  days and skips what is kept.
- **iNaturalist ties on faves shift between pages**, so one read of the top
  10,000 misses a few: the daily run rereads all of it (about 4 minutes).
  Paging past the 10,000th result is a 500.
- **A source's shape changing looks like its posts vanishing**: the recheck
  refuses to remove more than half of a day's batch. If it logs that, fix the
  parser (and its fake, first) before anything else.
