# qwerty: specification

An endless feed of interesting things in the browser, one post per screen:
pictures and their facts from Wikipedia, Commons, two museums, NASA and
iNaturalist. The scroll of X without the people shouting.

Status: decisions agreed 2026-11-29; nothing built yet.

- **Locked**: Sammy's call. **Default**: Claude's, to confirm. **Open**: to ask.
- Stack and look are `STACK.md` and `DESIGN.md`; where this is silent, they
  decide. Every number is tunable.

## 1. Pillars

1. **Things, not takes.** Only curated, open sources; no posts by the public,
   no comments, no counts.
2. **The sources speak.** A post is the source's own image and words, cut to
   fit; no model writes or rewrites anything.
3. **No algorithm.** The same shuffle rules for everyone; nothing is learned
   about the reader.
4. **Always another one.** Endless, instant, and a rabbit hole when something
   grabs you.

| Area     | Decision                                                         |
| -------- | ---------------------------------------------------------------- |
| Name     | qwerty (Elliot's fish), `qwerty.sammysul.com` (Locked)           |
| Platform | Web app on lsel's stack, installable to the home screen (Locked) |
| Layout   | One post per screen; the page never scrolls (Locked)             |
| Session  | Endless (Locked)                                                 |
| Ranking  | None: a balanced shuffle, no taste learning (Locked)             |
| Accounts | None; no likes, saves or source toggles (Locked)                 |
| Sharing  | Copy the source's link (Locked)                                  |
| Language | English only (Default)                                           |
| Media    | Images only, no video (Default)                                  |

## 2. Sources

Only each source's own best-of picks, so the pool is small and strong.
Checked 2026-11-29.

| Source      | What                                             | Pool         | License                     | "More" follows                            |
| ----------- | ------------------------------------------------ | ------------ | --------------------------- | ----------------------------------------- |
| Wikipedia   | "Did you know" hooks, featured articles (Locked) | ~7k FA + DYK | CC BY-SA, credit            | links in the article's lead               |
| Commons     | Featured pictures (Locked)                       | ~23k         | per file, CC or PD only     | the file's other featured cats            |
| The Met     | Highlights with images (Locked)                  | 2,079        | public domain only          | same artist, then department              |
| Art Inst.   | Boosted works (Locked)                           | 426          | public domain only          | same artist                               |
| NASA        | Picture of the day, images only (Locked)         | ~11k         | only those credited to NASA | NASA image library, title words (Default) |
| iNaturalist | Research grade, most faved (Locked)              | 27M+         | CC0, CC BY, CC BY-SA only   | same family                               |

Out (Locked): "On this day", trending articles, "In the news", rover photos,
YouTube, RSS, Reddit, the museums' full collections.

Traps found while checking:

- The Met's `v1/search` was retired 2026-10-01; use `v1.1/search`, paged by
  `offset` and `limit` (500 at most); objects are still `v1/objects/{id}`.
  Objects have no description: the text is title, artist, date and medium.
- The Art Institute answers scripts with a Cloudflare challenge unless the
  request sends `AIC-User-Agent`, its image server too (a 403). Its
  `description` is CC BY 4.0, the rest CC0; 229 boosted works are public
  domain.
- APOD's own API (`api.nasa.gov/planetary/apod`) answers every date with a
  placeholder since the archive moved to science.nasa.gov (WordPress): read
  its `wp/v2/image-article?categories=22766` with `_envelope` for the page
  count. The migrated credits hide "Copyright" inside the text and name lone
  photographers; APOD says only NASA's images are public domain, so only
  credits naming NASA are kept (about a third).
- iNaturalist pages no deeper than the 10,000th result: that is the pool,
  read whole each day. The text is the species' Wikipedia summary from
  `v2/taxa`; a first photo may be non-commercial, so the first open one is
  used. About 1 in 10 photos is a GIF, some 17 MB animations: GIFs are
  left out.
- Wikipedia's REST `page/summary` gives a lead extract and lead image per
  article: the shape of most Wikipedia and iNaturalist (taxon) posts.
- "Did you know" has no API: hooks come from the "Recent additions" archive
  pages; a hook's bold link is its article.
- Commons' featured category dates a file by when it last joined, which a
  re-add resets (most say 2025 or later): it can't tell new from old, so a
  daily run reads the last 30 days and skips what is kept. About 1 in 20
  pictures has no English description and is left out.

## 3. A post

- **Image first**, most of the screen; under it **2–3 lines** of the source's
  text, cut at a sentence end to fit (Locked). `Enter` shows the rest.
- One line of credit: source, author, license, as the license requires.
- No image, no post: a hook without one borrows its article's lead image, or
  is skipped (Locked).
- Zoom (`z`, pinch) loads the source's large image and pans (Locked).

## 4. The feed

- **Sources take turns**: Wikipedia, Commons, museums (The Met and the Art
  Institute share one turn), NASA, iNaturalist (Default). A source whose
  unseen pool runs out drops out of the turns.
- **New first**: posts added since the reader's last visit open the feed.
- **No repeats without accounts**: the browser keeps a random seed, how many
  posts it has shown, and its last visit (Locked). The seed fixes the shuffle;
  the server replays it and skips that many. Posts added mid-way may cause a
  rare repeat or skip. Clearing the browser starts a fresh shuffle.
- The next 3 posts' images load ahead, so a swipe never waits (Locked).

## 5. More: the rabbit hole

- `Enter` (tap) on a post puts related posts next (section 2's last column),
  fetched from the source on demand and shown as they arrive ("Asking
  Wikipedia…"); then the feed drifts back to the shuffle (Locked).
- A **trail** of the posts that led here (octopus → ink → Japanese prints),
  one line above the post; `Esc` steps back along it (Locked).
- Related posts are kept like any other, so the pool grows where readers dig.

## 6. Controls

| Key       | Touch         | Does                     |
| --------- | ------------- | ------------------------ |
| `j` / `k` | swipe up/down | next / previous post     |
| `Enter`   | tap           | more: text, then related |
| `Esc`     |               | back along the trail     |
| `z`       | pinch         | zoom                     |
| `c`       |               | copy the source's link   |
| `?`       |               | the keys                 |

## 7. Server

- **Fetch**: a daily job per source (new hooks, today's picture, new featured
  pictures, iNaturalist's top faved); the first run backfills each pool.
  Duplicates go by source URL. Every source has a Valibot schema and a fake in
  its real shape (`STACK.md`).
- **Store**: posts in `bun:sqlite`, text kept as long as it's valid (about
  1 KB a post).
- **Images**: proxied and cached on disk through `/api/media` (the CSP allows
  only `'self'`), hosts allow-listed per source; a size cap (5 GB, Default),
  least-used evicted.
- **Cleanup**: a rolling recheck, each post about every 30 days (Default); a
  post deleted at its source, or whose license is no longer open, is removed
  (Locked). Old but valid posts stay.
- **API**: one request per screen: `/api/feed?seed&shown&since` returns the
  next posts; `/api/more?post` returns related posts in
  parts (grab's `pending`).
- Upstream failures only reach the reader through "more"; the feed reads the
  local store.

## 8. Not in v1

Likes, accounts, source toggles, taste learning, video, comments, "meanwhile"
pairings by year, server-rendered share pages.
