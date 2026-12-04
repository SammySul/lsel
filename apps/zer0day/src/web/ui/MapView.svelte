<!-- The map panel: the nodes traced so far and the selected one. -->
<script lang="ts">
import { List } from "@sammysul/lsel";
import { CELL_ADDON_IDS, CELL_ADDONS, RESPEC_COST, SPEC_IDS, SPECS } from "../../content/cells.ts";
import { OWNER_NAMES, REGIONS } from "../../content/factions.ts";
import { VAULTS } from "../../content/ops.ts";
import { vaultAt } from "../../sim/botnets.ts";
import { HOME, mapOf, type NetNode, type NodeId } from "../../sim/map.ts";
import { cellAt, cellSlots, claimable, ownerOf } from "../../sim/rules.ts";
import type { Game } from "../game.svelte.ts";
import { stacks } from "./format.ts";

let { game, selected = $bindable() }: { game: Game; selected: NodeId } = $props();

const snapshot = $derived(game.snapshot);
const map = $derived(mapOf(snapshot.seed));
const shown = $derived(map.nodes.filter((node) => snapshot.revealed.includes(node.id)));
const implants = $derived(snapshot.items["implant"] ?? 0);
const slots = $derived(cellSlots(snapshot));

// List names rows by string, the game by NodeId
const select = (id: string | undefined) => {
  const found = shown.find((node) => String(node.id) === id);
  if (found !== undefined) selected = found.id;
};

const actions = [
  {
    key: "Enter",
    label: "Claim with an implant",
    run: (node: NetNode) => game.send({ kind: "claim", node: node.id }),
  },
];
</script>

<section class="lsel-appear">
  <header>
    <h2>Map</h2>
    <span>{shown.length} of {map.nodes.length} traced</span>
  </header>
  <p class="dim">
    The nodes Recon has traced. Select one to claim it with an implant or set up its cell.
  </p>
  <List
    items={shown}
    id={(node) => String(node.id)}
    bind:selected={() => String(selected), select}
    label="Nodes"
    {actions}
  >
    {#snippet row(node, here)}
      {@const owner = ownerOf(snapshot, node.id)}
      {@const cell = cellAt(snapshot, node.id)}
      {@const vault = vaultAt(snapshot.seed, node.id)}
      <div class="row">
        <div class="line">
          <span>{node.name}</span>
          <span class="dim">{REGIONS[node.tier - 1]?.name}, {OWNER_NAMES[owner].toLowerCase()}</span>
        </div>

        {#if here && vault !== undefined}
          <p class="dim">{VAULTS[vault].name} is here: a vault for a botnet to run.</p>
        {/if}
        {#if here && node.id === HOME}
          <p class="dim">Your floor.</p>
        {:else if here && claimable(snapshot, node.id)}
          <div class="line">
            <span class="note">{implants === 0 ? "Needs an implant from Build-out" : ""}</span>
            <button
              type="button"
              disabled={implants === 0}
              onclick={() => game.send({ kind: "claim", node: node.id })}
            >
              Claim with an implant <kbd>Enter</kbd>
            </button>
          </div>
        {:else if here && cell !== undefined}
          <div class="choices" role="group" aria-label="Cell">
            {#each SPEC_IDS as spec (spec)}
              <button
                type="button"
                aria-pressed={cell.spec === spec}
                onclick={() => game.send({ kind: "specialize", node: node.id, spec })}
              >
                {SPECS[spec].name}
              </button>
            {/each}
          </div>
          <p class="dim">
            {cell.spec === null
              ? "Pick what this cell does. The first choice is free."
              : `${SPECS[cell.spec].gives}. A change costs ${stacks(RESPEC_COST)}.`}
          </p>
          <div class="choices" role="group" aria-label="Add-ons">
            {#each CELL_ADDON_IDS as addon (addon)}
              {@const kits = snapshot.items[CELL_ADDONS[addon].kit] ?? 0}
              <button
                type="button"
                disabled={kits === 0 || cell.addons.length >= slots}
                onclick={() => game.send({ kind: "install", node: node.id, addon })}
              >
                Install a {CELL_ADDONS[addon].name.toLowerCase()} ({kits})
              </button>
            {/each}
          </div>
          <p class="dim">
            {CELL_ADDON_IDS.map((m) => `${CELL_ADDONS[m].name}: ${CELL_ADDONS[m].gives.toLowerCase()}`).join(". ")}.
            Kits come from Build-out.
          </p>
          <p class="dim">
            {cell.addons.length} of {slots} add-ons{cell.addons.length > 0
              ? `: ${cell.addons.map((m) => CELL_ADDONS[m].name.toLowerCase()).join(", ")}`
              : ""}
          </p>
        {:else if here && (owner === "gangs" || owner === "bots")}
          <p class="note">
            Held by {OWNER_NAMES[owner].toLowerCase()}. A botnet takes it by beating its garrison:
            Botnets lists it once you have one.
          </p>
        {:else if here && owner !== "you" && owner !== "none"}
          <p class="dim">Held by {OWNER_NAMES[owner]}. Its market is open to Fencing.</p>
        {/if}
      </div>
    {/snippet}
    {#snippet empty()}
      Nothing traced yet: Recon traces nodes.
    {/snippet}
  </List>
</section>

<style>
  section {
    padding: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  header,
  .line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-3);
  }
  .row {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  p {
    margin: 0;
  }
  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .dim {
    color: var(--subtle);
  }
  .note {
    color: var(--warning);
  }
</style>
