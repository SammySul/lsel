# zer0day

Shared rules come from lsel's `CLAUDE.md`; this file holds only this project's
traps.

- **Browser tests stop the page clock** (`page.clock`) and move it with
  `fastForward`. `runFor` fires every timer and frame on the way and runs past
  bun's 5 s test timeout; bun then kills the browser, and every later test
  fails with "browser has been closed".
- The scene's draw effect must read only values that rarely change (`size`,
  `still`, `view`, `label`): reading `game.snapshot` there throws away and
  rebuilds every line of the screen on every tick.
- The game's seed is random per page load, so anything rolled (mastery's
  double output, kept input) differs between runs: a browser test asserts
  those amounts with a pattern, and exact numbers only before mastery 10.
- The map is never saved, only the seed: changing `generateMap` moves the
  nodes of every saved game. Bump `SAVE_VERSION` with a migration that keeps
  the old map (or remaps owned and revealed nodes), never edit it in place.
- Vaults are placed from the seed too (`vaultNodes` in `src/sim/botnets.ts`):
  changing how it picks moves the vaults of every saved game.
- **A bot at home is rebuilt every tick, and a botnet leaves only when whole**:
  a sim test that lowers a bot's uptime before `launch` is refused, or finds
  it healed. Hurt it after it has arrived.
- **The floor plan is five rooms a row and needs 41 columns; a phone has 44**:
  a sixth column, or a `TINY` name over seven letters, leaves the phone's
  scene blank. The 44-column test in `scene.test.ts` is the phone.
- **Enter belongs to a focused button** (the kit's rule), disabled or not: a
  browser test that clicked one clicks a heading before pressing Enter for a
  list's action. `selectOption` does not move the focus.
- **Faction offers roll their own dice** (`dice` in `src/sim/factions.ts`),
  not `state.rng`: drawing them from the game's generator moved every fight
  test's rolls as soon as a test traced a faction's node.
- **Events and raids happen only in live ticks** (`tick(state, true)`, which
  only the page's own clock passes): a sim test of either passes `true`, and
  catch-up never does.
- **`give` records the first of an item in `found`** (the completion log): a
  test that compares a whole state lists what the run found, and items put in
  the lockers by a test's setup are not found.
- A change to `GameState` needs `SAVE_VERSION` + 1 and a step in
  `MIGRATIONS` (`src/save/document.ts`): players' saves and the sync service's
  rows are all at the old version.
- **Every AudioContext promise is caught** (`resume`, `suspend`, `close`):
  Firefox rejects one still pending when the page navigates and logs it as an
  error, which fails the quiet-console tests.
- Catch-up yields with a `MessageChannel`, not a timer: `page.clock` fakes
  timers in tests, and a hidden tab slows them to once a minute.
- `?seed=<n>` fixes a game's seed; the browser tests use seed 7 wherever they
  assert node names or rolled amounts.
- **An `AudioContext` is created only inside a key press or click** that
  counts as an activation (`navigator.userActivation`; Esc does not). Made any
  earlier, Firefox logs a console warning, which fails the quiet-console test.
- **CI on twelve has no audio device**: Firefox's and WebKit's AudioContext
  stays suspended there (Chromium fakes a device), so a sound test asserts the
  game's own calls (`audioSpy`), never `ctx.state === "running"`.
- In a sound test, `fastForward` is a catch-up, which is silent by design; use
  `runFor` for the few seconds of live play it needs.
- **A send may outlive its page unanswered** (every send under 64 KiB is
  `keepalive`: any one may be in flight as the page closes): the link's `sent` and the
  service's `?sent=` settle it on the next load. Moving the link forward
  before an answer loses a save whose send failed.
- **`pagehide` fires while the page is still visible**, before
  `visibilitychange`: a send on close can't hinge on visibility. `sync.leave`
  sends what's unsent, and is added after the game's own pagehide save.
- A browser test that leaves a page must wait on the service for its last send
  (`revision` in `e2e/saves.test.ts`): the page's ", synced" may be from before.
- **A test that needs the leaving send to land goes to `about:blank`**, not
  `page.close()`: Firefox drops pagehide's keepalive send (and at times its
  localStorage write) when Playwright closes the tab; failed 1 in 4 on twelve.
- **The lockers cap each item at 500**: a sim test that runs past that (an hour
  of scavenging, `while` until N bars) needs `squat({ lockers: 5 })`, or its job
  waits and the loop spins forever, hanging `bun test` with no output.
