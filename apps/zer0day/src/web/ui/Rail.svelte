<!-- The rail: every open department with its level, then the map and the botnets. -->
<script lang="ts">
import { DEPARTMENTS, type DepartmentId } from "../../content/departments.ts";
import { skillLevel } from "../../sim/botnets.ts";
import { departmentLevel, ownedNodes, working } from "../../sim/rules.ts";
import type { Game } from "../game.svelte.ts";
import type { View } from "./views.ts";

let {
  game,
  open,
  botnets,
  view,
  select,
}: {
  game: Game;
  open: readonly DepartmentId[];
  /** Whether there is an Uplink, and so a botnet. */
  botnets: boolean;
  view: View;
  select: (to: View) => void;
} = $props();

const views: View[] = $derived([...open, "map", ...(botnets ? (["botnets"] as const) : [])]);
const out = $derived(game.snapshot.botnets.some((botnet) => botnet.op !== null));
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
  <button type="button" aria-pressed={view === "map"} onclick={() => select("map")}>
    <span><kbd>m</kbd> Map</span>
    <span>{ownedNodes(game.snapshot).length}</span>
  </button>
  {#if botnets}
    <button type="button" aria-pressed={view === "botnets"} onclick={() => select("botnets")}>
      <span><kbd>n</kbd> Botnets</span>
      <span>
        {#if out}<span class="busy" aria-label="out">•</span>{/if}
        {skillLevel(game.snapshot, "command")}
      </span>
    </button>
  {/if}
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
    <option value="map" selected={view === "map"}>Map · {ownedNodes(game.snapshot).length} yours</option>
    {#if botnets}
      <option value="botnets" selected={view === "botnets"}>
        Botnets · Command {skillLevel(game.snapshot, "command")}{out ? " · out" : ""}
      </option>
    {/if}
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
