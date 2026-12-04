<!-- The game screen: the rail, the selected view, the scene, and the save and help panels. -->
<script lang="ts">
import { clock, count, go, keys, Page, percent, route, Swap, tear, when } from "@sammysul/lsel";
import { onDestroy, untrack } from "svelte";
import { version } from "../../package.json";
import { ACTIONS } from "../content/actions.ts";
import { CREW } from "../content/crew.ts";
import { DEPARTMENT_IDS, DEPARTMENTS } from "../content/departments.ts";
import { FACTION_IDS } from "../content/factions.ts";
import { ITEM_IDS, ITEMS } from "../content/items.ts";
import { LOCKER_SIZES } from "../content/rooms.ts";
import { type SaveDocument, toDocument } from "../save/document.ts";
import { HOME, mapOf } from "../sim/map.ts";
import { departmentOpen, met, space } from "../sim/rules.ts";
import { newGame } from "../sim/state.ts";
import { startGame } from "./game.svelte.ts";
import { createSound } from "./sound/sound.svelte.ts";
import { loadSave, writeSave } from "./storage.ts";
import { createSync, type SyncStatus } from "./sync.svelte.ts";
import Away from "./ui/Away.svelte";
import Botnets from "./ui/Botnets.svelte";
import Department from "./ui/Department.svelte";
import Factions from "./ui/Factions.svelte";
import { span } from "./ui/format.ts";
import Guide from "./ui/Guide.svelte";
import Inbox from "./ui/Inbox.svelte";
import MapView from "./ui/MapView.svelte";
import { createNotices } from "./ui/notices.svelte.ts";
import Rail from "./ui/Rail.svelte";
import SavePanel from "./ui/SavePanel.svelte";
import Scene from "./ui/Scene.svelte";
import { touchedBy, type View } from "./ui/views.ts";

let { readOnly }: { readOnly: boolean } = $props();

/** A new game's seed: `?seed=7` in the address picks it, otherwise it is random. */
function pickSeed(): number {
  const asked = new URLSearchParams(location.search).get("seed");
  if (asked !== null && /^\d{1,9}$/.test(asked)) return Number(asked);
  const [random = 0] = crypto.getRandomValues(new Uint32Array(1));
  return random;
}

const loaded = loadSave();
const saved = loaded.kind === "save" ? loaded.doc : null;
const initial = saved?.state ?? newGame(pickSeed());
/** The save this device last wrote, which export and sync send. */
let latest: SaveDocument = saved ?? toDocument(structuredClone(initial), Date.now());
let savedAt = $state<number | null>(saved?.savedAt ?? null);
let replacing = false;

const map = mapOf(initial.seed);
const sound = createSound();
const notices = createNotices(map);

/** Puts another save in this browser and starts over from it. */
function replace(doc: SaveDocument): void {
  // no send of the game being replaced as the page reloads
  replacing = true;
  game.stop();
  writeSave(doc);
  location.reload();
}

const sync = createSync({ latest: () => latest, replace });
const SYNC_NOTES: Record<SyncStatus["kind"], string> = {
  off: "",
  syncing: "",
  synced: ", synced",
  failed: ", sync failed",
  conflict: ", sync waiting",
};
const savedLabel = $derived(
  readOnly
    ? "Read only"
    : savedAt === null
      ? "Not saved yet"
      : `Saved ${clock(savedAt)}${SYNC_NOTES[sync.status.kind]}`,
);
// every label at its widest: with tabular figures, no time is wider than 12:00
const SAVED_LABELS = [
  "Read only",
  "Not saved yet",
  ...["AM", "PM"].flatMap((half) =>
    Object.values(SYNC_NOTES).map((note) => `Saved 12:00 ${half}${note}`),
  ),
];
const game = startGame({
  state: initial,
  savedAt: saved?.savedAt ?? null,
  readOnly: untrack(() => readOnly),
  hear(event) {
    sound.hear(event);
    notices.hear(event);
  },
  save(state, at) {
    if (replacing) return;
    latest = toDocument(structuredClone(state), at);
    if (writeSave(latest)) savedAt = at;
    sync.saved();
  },
});
if (!untrack(() => readOnly)) void sync.start();
const leave = () => {
  if (!replacing) sync.leave();
};
// added after the game's own pagehide save, so it runs after it
addEventListener("pagehide", leave);
onDestroy(() => {
  removeEventListener("pagehide", leave);
  game.stop();
  sound.stop();
  notices.stop();
});

const open = $derived(DEPARTMENT_IDS.filter((id) => departmentOpen(game.snapshot, id)));
/** The Uplink gives the first botnet, and with it the view. */
const botnets = $derived(game.snapshot.botnets.length > 0);
/** Factions once one is met; the inbox once anything has arrived. */
const factions = $derived(FACTION_IDS.some((faction) => met(game.snapshot, faction)));
const inbox = $derived(game.snapshot.seen.length > 0);
const others = $derived<View[]>([
  "map",
  ...(botnets ? (["botnets"] as const) : []),
  ...(factions ? (["factions"] as const) : []),
  ...(inbox ? (["inbox"] as const) : []),
]);
const view: View = $derived(
  [...others, ...DEPARTMENT_IDS].find((id) => route.path === `/${id}`) ?? "scavenging",
);
let node = $state(HOME);
let guideOpen = $state(false);
let savesOpen = $state(false);

const touched = $derived(touchedBy(view));
// counts keep the largest Lockers' width, which an upgrade (a timer job) reaches by itself; coin has no cap, so its width is set
const WIDEST_COUNT = [count(LOCKER_SIZES.at(-1) ?? 0)];
const WIDEST_COIN = [count(999_999)];
const FULL = ["full"];

// coin, then what this view works with, all from the start at 0: nothing arrives later and pushes the rest
const stock = $derived(ITEM_IDS.filter((id) => id === "coin" || touched.has(id)));

// go() sets the view before the address, so the next key press already acts on the new view
const select = (to: View) => go(`/${to}`);

keys(() => [
  ...open.map((id) => ({
    key: DEPARTMENTS[id].key,
    label: DEPARTMENTS[id].name,
    run: () => select(id),
  })),
  { key: "m", label: "Map", run: () => select("map") },
  ...(botnets ? [{ key: "n", label: "Botnets", run: () => select("botnets") }] : []),
  ...(factions ? [{ key: "f", label: "Factions", run: () => select("factions") }] : []),
  ...(inbox ? [{ key: "i", label: "Inbox", run: () => select("inbox") }] : []),
  { key: "o", label: "Saves and sync", run: () => (savesOpen = !savesOpen) },
  { key: "s", label: "Sound on or off", run: sound.toggle },
  { key: "h", label: "How it works, and volume", run: () => (guideOpen = !guideOpen) },
  {
    key: "Escape",
    label: "Back out",
    run: () => {
      guideOpen = false;
      savesOpen = false;
      game.dismissSummary();
    },
  },
]);
</script>

<Page name="zer0day" {version} source="https://git.sammysul.com/SammySul/lsel/src/branch/main/apps/zer0day" width={1600} fill>
  {#snippet actions()}
    <span class="saved dim" aria-live="polite">
      <Swap text={savedLabel} options={SAVED_LABELS} align="start" />
    </span>
    <button type="button" aria-pressed={savesOpen} onclick={() => (savesOpen = !savesOpen)}>
      Saves <kbd>o</kbd>
    </button>
    <button type="button" aria-pressed={!sound.settings.muted} onclick={sound.toggle}>
      Sound <kbd>s</kbd>
    </button>
    <button type="button" aria-pressed={guideOpen} onclick={() => (guideOpen = !guideOpen)}>
      Guide <kbd>h</kbd>
    </button>
  {/snippet}

  <ul class="stock" aria-label="Stock">
    {#each stock as id (id)}
      {@const n = game.snapshot.items[id] ?? 0}
      <li>
        <span class="dim">{ITEMS[id].name}</span>
        <Swap text={count(n)} options={id === "coin" ? WIDEST_COIN : WIDEST_COUNT} align="end" />
        {#if id !== "coin"}
          <span class="note"><Swap text={space(game.snapshot, id) === 0 ? "full" : ""} options={FULL} align="start" /></span>
        {/if}
      </li>
    {/each}
  </ul>

  <div class="game">
    <Rail {game} {open} {others} {view} {select} />

    <div class="middle">
      {#if readOnly}
        <aside class="panel" aria-label="Read only">
          <p>
            zer0day is open in another tab. This one only shows the game, and takes over when that tab
            closes.
          </p>
        </aside>
      {/if}
      {#if loaded.kind === "unreadable"}
        <aside class="panel" aria-label="Save">
          <p class="note">
            The save in this browser could not be read ({loaded.reason}). It is kept aside, and this
            is a new game.
          </p>
        </aside>
      {/if}
      <Away {game} {map} />
      {#if sync.status.kind === "conflict"}
        {@const { mine, theirs } = sync.status}
        <aside class="panel" aria-label="Choose a save" {@attach tear()}>
          <h2>Two saves</h2>
          <p>This device and the synced save have both moved on. Which one continues?</p>
          <dl>
            <dt>This device</dt>
            <dd>Played {span(mine.playedMs)}, saved {when(mine.savedAt)}</dd>
            <dt>Synced</dt>
            <dd>Played {span(theirs.playedMs)}, saved {when(theirs.savedAt)}</dd>
          </dl>
          <div class="line">
            <button type="button" onclick={sync.useTheirs}>Use the synced one</button>
            <button type="button" onclick={sync.keepMine}>Keep this device's</button>
          </div>
        </aside>
      {/if}
      {#if savesOpen}
        <SavePanel
          latest={() => latest}
          {sync}
          load={(doc) => {
            sync.outOfStep();
            replace(doc);
          }}
        />
      {/if}
      {#if guideOpen}
        <Guide {sound} />
      {/if}
      {#if view === "map"}
        <MapView {game} bind:selected={node} />
      {:else if view === "botnets"}
        <Botnets {game} />
      {:else if view === "factions"}
        <Factions {game} />
      {:else if view === "inbox"}
        <Inbox {game} />
      {:else}
        {#key view}
          <Department {game} department={view} />
        {/key}
      {/if}
    </div>

    <Scene
      {game}
      view={view === "botnets" ? view : view === "map" || view === "factions" ? "map" : "floor"}
      selected={node}
    />

    <div class="notices" aria-live="polite">
      {#each notices.list as notice (notice.id)}
        <p class="lsel-appear">{notice.text}</p>
      {/each}
    </div>
  </div>

  <ul class="crew" aria-label="Crew">
    {#each game.snapshot.crew as id (id)}
      {@const job = game.snapshot.jobs[id]}
      {@const { name, specialty } = CREW[id]}
      <li class="lsel-appear">
        {name}
        <span class="dim">
          {specialty.department === "all"
            ? "everything"
            : DEPARTMENTS[specialty.department].name.toLowerCase()}
          +{percent(specialty.bonus)}{(game.snapshot.fed[id] ?? 0) > 0 ? ", fed" : ""} ›
        </span>
        {#if job === undefined}
          <span class="dim">idle</span>
        {:else}
          {DEPARTMENTS[ACTIONS[job.action].department].name}
        {/if}
      </li>
    {/each}
  </ul>
</Page>

<style>
  /* one line each, cut short: a wrap would take the game's height */
  .stock,
  .crew {
    flex: none;
    list-style: none;
    margin: 0;
    padding: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .stock li,
  .crew li {
    display: inline;
  }
  .stock li + li,
  .crew li + li {
    margin-left: var(--space-5);
  }
  .stock,
  .saved {
    font-variant-numeric: tabular-nums;
  }
  .dim {
    color: var(--subtle);
  }
  .game {
    position: relative;
    flex: 1;
    display: grid;
    grid-template-columns: 240px minmax(300px, 400px) minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    min-height: 0;
    border: var(--border);
  }
  .middle {
    border-right: var(--border);
    overflow-y: auto;
  }
  dl {
    margin: 0;
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: var(--space-2) var(--space-4);
  }
  dd {
    margin: 0;
  }
  .panel {
    padding: var(--space-4);
    border-bottom: var(--border);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .panel p {
    margin: 0;
  }
  .panel .line {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-3);
  }
  .note {
    color: var(--warning);
  }
  .notices {
    position: absolute;
    right: var(--space-4);
    bottom: var(--space-4);
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: var(--space-2);
    pointer-events: none;
  }
  .notices p {
    margin: 0;
    padding: var(--space-2) var(--space-3);
    background: var(--raise);
    border: var(--border);
  }
  @media (max-width: 800px) {
    .game {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: 180px auto minmax(0, 1fr);
    }
    .game > :global(.scene) {
      order: -1;
    }
    .middle {
      border-right: 0;
      border-top: var(--border);
    }
  }
</style>
