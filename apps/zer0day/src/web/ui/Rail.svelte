<!-- The rail: every open department with its level, then the map, the botnets, the factions and the inbox. -->
<script lang="ts">
import { percent } from "@sammysul/lsel";
import { DEPARTMENTS, type DepartmentId } from "../../content/departments.ts";
import { FACTION_IDS } from "../../content/factions.ts";
import { skillLevel } from "../../sim/botnets.ts";
import { completion } from "../../sim/completion.ts";
import { departmentLevel, met as isMet, ownedNodes, working } from "../../sim/rules.ts";
import type { Game } from "../game.svelte.ts";
import type { View } from "./views.ts";

let {
  game,
  open,
  others,
  view,
  select,
}: {
  game: Game;
  open: readonly DepartmentId[];
  /** The views past the departments that are open: the map always, the rest once they have something. */
  others: readonly View[];
  view: View;
  select: (to: View) => void;
} = $props();

const views: View[] = $derived([...open, ...others]);
const out = $derived(game.snapshot.botnets.some((botnet) => botnet.op !== null));
const met = $derived(FACTION_IDS.filter((faction) => isMet(game.snapshot, faction)).length);
const waiting = $derived(game.snapshot.inbox.length);

/** Each view past the departments: its key, its name, and what its number says. */
const OTHERS: Partial<Record<View, { key: string; name: string; note: () => string }>> = {
  map: { key: "m", name: "Map", note: () => `${ownedNodes(game.snapshot).length}` },
  botnets: {
    key: "n",
    name: "Botnets",
    note: () => `${skillLevel(game.snapshot, "command")}`,
  },
  factions: { key: "f", name: "Factions", note: () => `${met}` },
  inbox: { key: "i", name: "Inbox", note: () => `${waiting}` },
  log: {
    key: "l",
    name: "Log",
    note: () => percent(Math.floor(completion(game.snapshot) * 100) / 100),
  },
};

const longNote = (v: View) =>
  v === "map"
    ? `${ownedNodes(game.snapshot).length} yours`
    : v === "botnets"
      ? `Command ${skillLevel(game.snapshot, "command")}${out ? " · out" : ""}`
      : v === "factions"
        ? `${met} met`
        : v === "inbox"
          ? `${waiting} waiting`
          : `${OTHERS.log?.note()} complete`;
</script>

<nav aria-label="Departments">
  {#each open as id (id)}
    <button type="button" aria-pressed={id === view} onclick={() => select(id)}>
      <span><kbd>{DEPARTMENTS[id].key}</kbd> {DEPARTMENTS[id].name}</span>
      <span>
        {#if working(game.snapshot, id)}<span class="busy" aria-label="running">•</span>{/if}
        {departmentLevel(game.snapshot, id)}
      </span>
    </button>
  {/each}
  {#each others as id (id)}
    {@const other = OTHERS[id]}
    {#if other !== undefined}
      <button type="button" aria-pressed={view === id} onclick={() => select(id)}>
        <span><kbd>{other.key}</kbd> {other.name}</span>
        <span>
          {#if (id === "botnets" && out) || (id === "inbox" && waiting > 0)}<span class="busy" aria-label={id === "inbox" ? "waiting" : "out"}>•</span>{/if}
          {other.note()}
        </span>
      </button>
    {/if}
  {/each}
  <!-- a phone's one control in place of the buttons, so the panel keeps its height however many are open -->
  <select
    aria-label="Department"
    onchange={(event) => {
      const to = views.find((v) => v === event.currentTarget.value);
      if (to !== undefined) select(to);
    }}
  >
    {#each open as id (id)}
      <option value={id} selected={id === view}>
        {DEPARTMENTS[id].name} · Lv {departmentLevel(game.snapshot, id)}{working(game.snapshot, id) ? " · running" : ""}
      </option>
    {/each}
    {#each others as id (id)}
      <option value={id} selected={id === view}>{OTHERS[id]?.name} · {longNote(id)}</option>
    {/each}
  </select>
</nav>

<style>
  nav {
    display: flex;
    flex-direction: column;
    /* a dozen buttons fit a laptop's height */
    gap: var(--space-1);
    padding: var(--space-4);
    border-right: var(--border);
    min-height: 0;
    overflow-y: auto;
  }
  select {
    display: none;
  }
  button {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
    text-align: left;
    font-variant-numeric: tabular-nums;
  }
  .busy {
    color: var(--accent);
  }
  @media (max-width: 800px) {
    nav {
      border-right: 0;
      border-top: var(--border);
      padding: var(--space-3);
    }
    button {
      display: none;
    }
    select {
      display: block;
      width: 100%;
    }
  }
</style>
