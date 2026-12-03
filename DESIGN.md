# Design

One look for everything, taken from the terminal: dark, square, quiet.
The values live in `theme/` and reach every app as `tokens.css` in
`@sammysul/lsel`; use the variables, never the hex values. The package's
components (`Page`, `Tabs`, `Toggles`, `List`, `Grid`, `Status`, `Empty`,
`Action`, `Field`, `Swap`) are these rules in code: use them rather than rebuilding them.
A piece the layout rules need (a fitted grid, a stable label) goes into the kit
at once, so no app hand-rolls layout; any other piece waits for a second app.

## Palette

fsociety: near-black with a cold grade, grey-white text and one red accent,
the same palette the terminal, nvim and the desktop use (`squares` imports it
from here). There is one palette and no light mode; the system's setting
changes nothing.

| Variable                            | Use                                                                                                                                                         |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--base`                            | page background                                                                                                                                             |
| `--raise`, `--surface`              | panels, rows, inputs: one step up each; depth comes from these steps, never from shadows                                                                    |
| `--overlay`                         | borders and dividers                                                                                                                                        |
| `--highlight`                       | text selection                                                                                                                                              |
| `--text`                            | body text                                                                                                                                                   |
| `--subtle`                          | secondary text, on `--base` or `--raise` only                                                                                                               |
| `--muted`                           | disabled and decorative text only: it fails AA for reading                                                                                                  |
| `--accent`                          | focus, links, the primary action, the selected row's left bar, a pressed toggle's border; as text it sits on `--base` only (it fails AA on anything raised) |
| `--error`, `--warning`, `--success` | states; text in a state color sits on `--base`, so a selected row or a pressed toggle gets a border, not a fill                                             |
| `--select`                          | the text cursor                                                                                                                                             |
| `--term-0` … `--term-15`            | the terminal's 16 colors, for charts                                                                                                                        |
| `--base00` … `--base0F`             | the palette in base16's slots, for syntax highlighting, as nvim colors code (yank-wars' editors)                                                            |

Readable pairs are pinned by `theme/contrast.test.ts` (WCAG AA, 4.5:1). Text on a filled `--accent` button is `--base`.

An app may add a content palette for its art; the interface around it still
uses these variables. A scene of text (zer0day's) needs none: it is drawn in
these.

## Type

- **Cantarell for the interface, DejaVu Sans Mono for code** (Kali's GNOME
  pair): `--font` and `--font-mono`, Regular (400) and Bold (700) only,
  self-hosted and subset to the Latin, punctuation and symbol blocks
  (`tokens.css` loads the `.woff2` files beside it; their licenses ship with
  them). Mono covers
  `pre`, `code`, `kbd`, an app's code-editing surface, and the machine's voice:
  the header's prompt, a picture's transfer log, the `?` man page, and
  file-like facts (a credit, an id, a size, a version, a date) in `.lsel-meta`,
  small and in `--subtle`, so data reads as data and prose stays prose.
- **MrRobot for the app's name only** (`--font-display`, the show's title
  face, capitals only, Regular): the `Page` header's name and the favicon, in
  `--accent`. No other family, except a pixel display face for a game's title.
- Sizes: `--text-xs` 12, `--text-sm` 14 (body), `--text-md` 16, `--text-lg`
  20, `--text-xl` 28; `--text-display` 40 for the one number a screen is about
  (a score, a timer). Line height 1.5.
- Sentence case everywhere, including buttons and headings.

## Shape

- **No rounding**: `border-radius: 0` on everything (`tokens.css` sets it).
- 1px borders in `--overlay`; no shadows, gradients, blur or transparency
  effects. The one texture is the terminal's, exactly as Sammy's Ghostty
  shader (`squares`' `crt.glsl`) draws it, over everything (`tokens.css`:
  `body::after`, or a modal dialog's own while one is open, fixed over the
  window, ignoring the pointer): scanlines in the shader's cosine with a
  period of 6 device pixels, rows at ×0.78, ×0.88, ×0.98, ×0.98, ×0.88, ×0.78
  (a 6 CSS px tile, 3 on a 2× screen, 2 on a 3×), and a vignette, ×(1 − 0.4(dx² + dy²)) from the window's
  center, ×0.8 in its corners. Text is that much dimmer; the contrast pairs
  are checked without it.
- A page's content sits in `main`, which `tokens.css` frames with a border and
  a gap to the window (`--frame-gap`, smaller on a phone); `Page` draws it and
  sets its `max-width` (`width`) and padding.
- Spacing on a 4px grid: `--space-1` … `--space-7` (4, 8, 12, 16, 24, 32, 48).

## Layout

An app screen fits the window and holds still. `lselLayout()` checks both in
every app's browser tests, at 1280×800 and 390×844 (`LAYOUT_SIZES`).

- **The page never scrolls.** What can grow (rows, tiles) goes in a fitted
  `List` (`fit`) or a `Grid`: it takes the height left and pages instead of
  growing, a `List` with `h`/`l`, a `Grid` with `PgUp`/`PgDn` (its
  `h`/`l` move between tiles). A screen with one working area (a game, an
  editor) is a `Page fill`, its children taking the height left with the
  page's gap between them; a fitted `List` in it takes the rows that room
  leaves. Below a fitted list's minimum the page scrolls rather than overlap.
- **Nothing moves by itself.** What arrives later (loading, polling, a timer)
  takes space kept for it from the start; only the user's own key or click may
  move things (folding the key hints, an error under a submitted field).
  - A line that may appear (waiting, a count, a warning) has its place from the
    start, empty until then.
  - Controls that load later (players, filters) keep their row
    (`--control-height`): a row of toggles is a `Toggles`, a line high (two on
    a phone) from the start, which pages with `[`/`]` rather than cutting off
    what doesn't fit. A label that changes keeps
    its widest width (`Swap`, `Action`).
  - A list or grid keeps its height through loading, filtering and paging,
    fillers included; an empty one says so in its place.
  - Inside a fitted frame, text stays on one line, cut with an ellipsis: a wrap
    would change the row count. Secondary detail goes in the pager row
    (`foot`), on a line of its own when the pager is narrow (under 480px: a
    phone, a sidebar), there even when empty.
- **The list or grid gets the height.** Related controls group with
  `--space-3`, sections with the page's gap; prose that would wrap on a phone
  is cut short instead.
- `tokens.css` does its part: fonts load with `font-display: optional` (a late
  font would move every line it sets). A face that misses the first paint
  stays a fallback for that page view, so `lselFonts()` inlines MrRobot, whose
  fallback looks broken.

## Elements

`tokens.css` styles buttons (outlined on `--base`; a pressed toggle has an
accent border), selects, inputs, `kbd`, links, `h1`/`h2`, `pre` blocks and
tables. Apps use those elements as they are and keep their own CSS to layout; a
component may extend an element (a column's alignment, a color that carries
meaning), never restyle it, by element or by a class on it (`.chip` on a
button).

## Interaction

- **The machine says hello**: once a visit the header's prompt types `hello,
  friend.` as the app opens (by hand's pace), then clears; a wait that shows
  takes the line from it. `?` lists the keys as the app's man page: `NAME(1)`
  at the head, `KEYS`, each key in the accent, the version at the foot.
- **Text fields have the terminal's cursor**: a red block caret where the
  browser draws one (`caret-shape`), a red line elsewhere; selected text is
  `--highlight`, as the terminal (`squares`) draws both.
- **Keyboard first**: every action has a key, and the key is shown next to it
  (`<kbd>`). `j`/`k` move (`h`/`l` too in a `Grid`), `Enter` opens, `Esc`
  backs out, `/` searches, `?` lists the keys. A page's main keys sit under its title (`Page` draws them);
  `K` or the Keys button folds them away, remembered per app. A touch screen
  (`pointer: coarse`) has no keys to show: `Page` hides the hints and the Keys
  button, and `tokens.css` the `<kbd>` in buttons and links. Prose that names a
  key ("`R` loads the rest") is the app's to word or hide there. A move that
  only a key does (next, back out) gets a button there instead, 48 px tall,
  in a fixed bar at the bottom where the thumb is. No swipes or taps on text
  beside it: an unseen second way to do what a button does only surprises. A
  tap on a picture zooms it, and a pinch is the browser's.
- Focus is always visible: `--focus`, a 2px accent outline, there at once (its
  color is never eased).
- Nothing only works on hover or with a mouse. Hover marks a control only where
  the pointer can hover (`hover: hover`): on a touch screen a tapped button
  would stay marked.
- **Motion is subtle and on by default**, and even: `--ease` (ease-in-out)
  for what changes, `--ease-out` (settling in) for what appears, never a lurch.
  Controls ease their color and border changes (`--motion-fast`, 150 ms, set
  by `tokens.css`); content that appears or swaps fades in (`.lsel-appear`,
  `--motion`, 180 ms); charts animate to new values (`--motion-slow`, 300 ms).
  The header's prompt types a character every 22 ms, its cursor blinking once a
  second; waiting words decrypt in over 600 ms; a picture that kept the reader
  waiting scans in top to bottom behind a red line (300 ms).
  Nothing moves for decoration, except inside a game's scene (zer0day's
  server lights) and the terminal's glitch: when the app opens, the screen changes
  (`route.path`) or the tab comes back, `Page` puts the shader's glitch on
  the frame (`main`) as an SVG filter for 150 ms, redrawn every frame with a
  strength k falling from 1 to 0: of the window's 18-device-pixel bands, those
  whose hash of band and 60th of a second passes 0.8 (about one in five) tear
  sideways by up to ±30·k device pixels, and red and blue each shift 4·k device
  pixels from green, opposite ways. A filter moves nothing in the layout. Never
  within a second of a keystroke into a field. Between those, one element tears
  in the same way (`tear()`, `.lsel-tear`, 180 ms) when something happens to
  it: a panel opening (the `?` keys, a sheet, a zoomed picture, a preview), an
  error landing (`Status`, `Field`, a failed `Action`), a view switched in
  place (dajaj's tabs); and a word changing in place flickers like a redrawn
  terminal line (`flick()`, an `Action`'s busy and done). Never while
  scrolling, typing or hovering, on a timer, or on each `j`/`k` step through a
  list or feed: those fade in (`.lsel-appear`). `prefers-reduced-motion` stops all
  of it: the CSS through `tokens.css`, anything driven from JavaScript
  (Chart.js, the Web Animations API, a canvas, the glitch) by checking the
  media query itself.

## States

Anything that waits, fails or comes back empty says so in words, where its
content would be (`resource()` with `Status`, `Empty`, `Action`, `Field`). A view's status line is `role="status"`; an error that stops
the user is `role="alert"`.

- **Loading**: one line in `--subtle` naming what it waits for ("Asking
  PUBG…", not "Loading…"), decrypting in out of random characters (`Status`,
  `scramble`), and beside the app's name a shell prompt typing what runs
  (`$ GET /api/feed?…`, from `begin(line)`; `getJson` names its request),
  then `$ done 1.9s` (`Page` draws it; typed at once under reduced motion).
  Both show only after 300 ms, so a fast answer doesn't flash; the prompt sits
  in the header's own line and never moves it. A refresh keeps the old content
  on screen. No spinners or skeletons; a progress bar only for progress that
  is known (a download's bytes).
- **Pictures**: `Picture`, never a bare `<img>` (lsel-check): it holds its
  box and, once the wait shows, prints the transfer there as a shell would
  (`$ fetch host/path`, the status line, a block bar of the real bytes); a
  thumbnail shows the bar alone, an avatar nothing. The lines type out (`typing`,
  the prompt's pace), the cursor riding the line being written (`.lsel-at`);
  the bar fills a block at a time toward the bytes received, and the picture
  scans in once it is full. A failure types the server's own reason in
  `--error`, with Try again.
- **Not found**: the server answers a page that isn't there with the app and a
  404, and `Page` says it as a shell: `$ cd /path`, `bash: cd: /path: No such
  file or directory`, a blinking cursor, and a link to the start. Every app
  routes by `#/…`, so any other path is one.
- **Empty**: why it's empty and how to fill it, with the key ("No puzzles
  match. `0` shows every difficulty."). Never a blank area or a bare table
  header.
- **Error**: in `--error`, what failed and what to do, with `r` to retry where
  retrying can help. The last good content stays, with when it was fetched. An
  upstream's failure names the upstream ("PUBG is rate limiting; try again at
  3:05 PM").
- **Partial**: show what loaded, and one line counting what didn't.
- **Busy**: the control that started an action says what it's doing
  ("Downloading…"), is disabled and `aria-busy`; nothing else locks unless it
  would conflict.
- **Done**: confirmed in place, briefly ("Copied", back after 2 s), or in
  `--error` in the same place if it failed. No toasts.
- **Invalid input**: `aria-invalid` on the field (`tokens.css` gives it an
  `--error` border) and the reason under it in `--error`, checked on blur or
  submit, never while typing.

## Icon

An app's favicon is its first letter in MrRobot (`--font-display`), in
`--accent` on `--base`, square: `nix run lsel#favicon -- <letter> >
favicon.svg` (the letter is a path, so no font is needed to show it).

## Words

- Plain and short. Say what happened or what to do; no exclamation marks, no
  emoji.
- US spelling, 12-hour clock (3:05 PM); metric units and Celsius.
- Numbers with their unit, in units people read: distances in km or m,
  durations as h:mm or m:ss (`m:ss.t` where precision matters), dates as
  "Nov 18, 9:16 PM".
- Remember a screen's choices (selection, view, filters) across reloads in
  `localStorage`; never search text or anything secret.

## Not

- No light theme, no theme toggle.
- No icon fonts, no third-party fonts, scripts or trackers (strict CSP:
  `default-src 'self'`).
- No modal unless the user asked for it; no toasts that need dismissing.
