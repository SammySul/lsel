<!-- Where the botnet can go: every op a traced node offers, what it meets there, and the button that sends it. -->
<script lang="ts">
import { List } from "@sammysul/lsel";
import { FACTIONS } from "../../content/factions.ts";
import { DEFENSE_TYPES, HOSTILES, VAULTS } from "../../content/ops.ts";
import {
  hostilesAt,
  type LaunchBlock,
  launchBlock,
  opsAt,
  route,
  vaultAt,
} from "../../sim/botnets.ts";
import { mapOf, nodeOf } from "../../sim/map.ts";
import { atWar, isFaction, ownerOf } from "../../sim/rules.ts";
import type { Game } from "../game.svelte.ts";
import { common, stacks } from "./format.ts";

let { game, botnet }: { game: Game; botnet: number } = $props();

let selected: string | undefined = $state();

const snapshot = $derived(game.snapshot);
const map = $derived(mapOf(snapshot.seed));

/** Every op a traced node offers, a raid first, then nearest first. */
const targets = $derived(
  snapshot.revealed
    .flatMap((node) =>
      opsAt(snapshot, node).map((kind) => ({
        id: `${kind}-${node}`,
        kind,
        node,
        name: nodeOf(map, node).name,
        vault: kind === "vault" ? vaultAt(snapshot.seed, node) : undefined,
        hops: route(snapshot, node)?.length ?? 0,
        block: launchBlock(snapshot, botnet, kind, node),
        meets: hostilesAt(snapshot, kind, node),
      })),
    )
    // a raid first: it costs the cell half its output until it is repelled
    .sort((a, b) => Number(b.kind === "raid") - Number(a.kind === "raid") || a.hops - b.hops),
);
type Target = (typeof targets)[number];

function title(target: Target): string {
  if (target.kind === "sweep") return `Sweep ${target.name}`;
  if (target.kind === "raid") return `Repel the raid on ${target.name}`;
  if (target.vault !== undefined) return `${VAULTS[target.vault].name}, at ${target.name}`;
  return `${target.name}'s garrison`;
}

function how(target: Target): string {
  if (target.kind === "sweep") {
    return "Groups keep coming until you call it home or every bot is offline. Each one beaten pays loot and Command xp.";
  }
  if (target.kind === "raid")
    return "Two waves. Beat them and the cell gives its full output again.";
  if (target.vault === undefined) {
    const owner = ownerOf(snapshot, target.node);
    const war =
      isFaction(owner) && !atWar(snapshot, owner)
        ? ` Going there means war with ${common(FACTIONS[owner].name)}.`
        : "";
    return `Three waves. Beat the last and the node is yours.${war}`;
  }
  return snapshot.vaults.includes(target.vault)
    ? "Three waves, the last with a boss. Cleared: its reward is paid."
    : `Three waves, the last with a boss. The first clear pays ${stacks(VAULTS[target.vault].reward)}.`;
}

function why(block: LaunchBlock | null): string {
  switch (block?.kind) {
    case undefined:
    case "no-target":
      return "";
    case "out":
      return "The botnet is out";
    case "no-bots":
      return "Add a board first";
    case "no-payload":
      return "Fit a payload first";
    case "rebuilding":
      return "Rebuilding";
    case "burners":
      return `Needs ${stacks([{ item: "burner", amount: block.needs }])}`;
    default: {
      const _exhaustive: never = block;
      return "";
    }
  }
}

const send = (target: Target) =>
  game.send({ kind: "launch", botnet, op: target.kind, node: target.node });

const actions = [{ key: "Enter", label: "Send the botnet", run: send }];
</script>

<List items={targets} id={(target) => target.id} bind:selected label="Targets" {actions}>
  {#snippet row(target, here)}
    <div class="row">
      <div class="line">
        <span>{title(target)}</span>
        <span class="dim">{target.hops} {target.hops === 1 ? "hop" : "hops"}</span>
      </div>
      <div class="dim">
        Meets {target.meets
          .map((id) => `${common(HOSTILES[id].name)} (${DEFENSE_TYPES[HOSTILES[id].lean].toLowerCase()})`)
          .join(", ")}
      </div>
      {#if here}
        <p class="dim">{how(target)}</p>
      {/if}
      <div class="line">
        <span class="note">{why(target.block)}</span>
        <button type="button" disabled={target.block !== null} onclick={() => send(target)}>
          Send the botnet {#if here}<kbd>Enter</kbd>{/if}
        </button>
      </div>
    </div>
  {/snippet}
  {#snippet empty()}
    Nowhere to go yet: Recon traces the nodes a botnet can reach.
  {/snippet}
</List>

<style>
  .row {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-3);
  }
  p {
    margin: 0;
  }
  .dim {
    color: var(--subtle);
  }
  .note {
    color: var(--warning);
  }
</style>
