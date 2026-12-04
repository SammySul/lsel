<!-- The botnet panel: its bots and what they carry, the ops levels, patches, and the list of targets. -->
<script lang="ts">
import { count, keys, percent } from "@sammysul/lsel";
import { ITEMS } from "../../content/items.ts";
import {
  BOT_LEVELS,
  DAMAGE_PER_LEVEL,
  DEFENSE_IDS,
  DEFENSE_PER_LEVEL,
  DEFENSE_TYPES,
  DEFENSES,
  type DefenseId,
  PATCH_EVERY_MS,
  PATCH_LEVELS,
  PAYLOAD_IDS,
  PAYLOAD_TYPES,
  PAYLOADS,
  type PayloadId,
  RIG_IDS,
  RIGS,
  SKILL_IDS,
  SKILLS,
} from "../../content/ops.ts";
import { botSlots, botStats, skillLevel } from "../../sim/botnets.ts";
import { LEVELS } from "../../sim/levels.ts";
import { mapOf, nodeOf } from "../../sim/map.ts";
import { raidWarning } from "../../sim/raids.ts";
import { patchShare } from "../../sim/rules.ts";
import type { Game } from "../game.svelte.ts";
import { opStatus } from "../scene/ops.ts";
import { seconds } from "./format.ts";
import Targets from "./Targets.svelte";

// the botnet shown, which the scene shows too; one until the Uplink reaches level III
let { game, picked = $bindable(0) }: { game: Game; picked?: number } = $props();

const snapshot = $derived(game.snapshot);
const many = $derived(snapshot.botnets.length);
const index = $derived(picked < many ? picked : 0);
const botnet = $derived(snapshot.botnets[index]);
const home = $derived(botnet?.op === null);
const slots = $derived(botSlots(snapshot));
/** The rigs to add: the board always, the others once there is one. */
const rigs = $derived(
  RIG_IDS.filter((id) => id === "board" || (snapshot.items[id] ?? 0) > 0).map((id) => ({
    id,
    count: snapshot.items[id] ?? 0,
  })),
);
const anyRig = $derived(rigs.some((rig) => rig.count > 0));
/** The cells a Listening post hears a raid coming for. */
const warned = $derived(raidWarning(snapshot));
const nextBot = $derived(BOT_LEVELS.find((level) => level > skillLevel(snapshot, "command")));

const recall = () => game.send({ kind: "recall", botnet: index });
const next = () => (picked = (index + 1) % many);

keys(() => [
  { key: "x", label: "Call the botnet home", run: recall },
  ...(many > 1 ? [{ key: "v", label: "Show the next botnet", run: next }] : []),
]);

/** The pieces a slot can take now: what it carries, and what the lockers hold. */
const choices = <T extends PayloadId | DefenseId>(ids: readonly T[], fitted: T | undefined) =>
  ids.filter((id) => id === fitted || (snapshot.items[id] ?? 0) > 0);

function refit(
  bot: number,
  fitted: PayloadId | DefenseId | undefined,
  value: string,
  slot?: number,
): void {
  const item = [...PAYLOAD_IDS, ...DEFENSE_IDS].find((id) => id === value);
  if (item !== undefined) {
    game.send({ kind: "fit", botnet: index, bot, item, ...(slot === undefined ? {} : { slot }) });
  } else if (fitted !== undefined) game.send({ kind: "unfit", botnet: index, bot, item: fitted });
}

const payloadLine = (id: PayloadId) => {
  const { type, min, max, everyMs } = PAYLOADS[id];
  return `${ITEMS[id].one ?? ITEMS[id].name}: ${PAYLOAD_TYPES[type].toLowerCase()}, ${min} to ${max} every ${seconds(everyMs)}`;
};

const defenseLine = (id: DefenseId) => {
  const { type, firewall, hardening, stealth } = DEFENSES[id];
  const adds = [
    ...(firewall > 0 ? [`firewall +${firewall}`] : []),
    ...(hardening > 0 ? [`hardening +${hardening}`] : []),
    ...(stealth > 0 ? [`stealth +${percent(stealth)}`] : []),
  ];
  return `${ITEMS[id].one ?? ITEMS[id].name}: ${DEFENSE_TYPES[type].toLowerCase()}, ${adds.join(", ")}`;
};
</script>

<section class="lsel-appear">
  <header>
    <h2>Botnets</h2>
    <span>Command {skillLevel(snapshot, "command")}</span>
  </header>
  <p class="dim">
    Rigs of yours out on the net. Fit each bot with a payload and a defense, send the botnet to a
    node, and it fights on its own, while you are away too. Each hop out burns a burner.
  </p>
  {#if botnet !== undefined}
    {#if many > 1}
      <div class="picker">
        <span class="choices" role="group" aria-label="Botnet shown">
          {#each snapshot.botnets as _, i (i)}
            <button type="button" aria-pressed={i === index} onclick={() => (picked = i)}>
              Botnet {i + 1}
            </button>
          {/each}
        </span>
        <span class="dim">next <kbd>v</kbd></span>
      </div>
    {/if}
    <div class="line">
      <span>Botnet {index + 1}: {opStatus(snapshot, index)}</span>
      {#if botnet.op !== null && botnet.op.phase !== "back"}
        <button type="button" onclick={recall}>Call it home <kbd>x</kbd></button>
      {/if}
    </div>
    {#if snapshot.raid !== null}
      <p class="note">
        Raid on {nodeOf(mapOf(snapshot.seed), snapshot.raid.node).name}: the cell gives half until a
        botnet repels it.
      </p>
    {:else if warned.length > 0}
      <p class="note">
        Chatter on the post: a raid within 2 minutes, at {warned
          .map((node) => nodeOf(mapOf(snapshot.seed), node).name)
          .join(" or ")}.
      </p>
    {/if}

    <Targets {game} botnet={index} />

    <h3>Bots</h3>
    <ul class="bots" aria-label="Bots">
      {#each botnet.bots as bot, i (i)}
        {@const stats = botStats(bot)}
        {@const slots = RIGS[bot.rig].payloads}
        {@const guards = RIGS[bot.rig].defenses}
        <li>
          <div class="line">
            <span>Bot {i + 1}, {RIGS[bot.rig].name.toLowerCase()}</span>
            <span class="dim">
              {bot.uptime <= 0
                ? "offline"
                : `uptime ${Math.ceil(bot.uptime)} of ${stats.uptime}, firewall ${Math.round(bot.firewall)} of ${stats.firewall}`}
            </span>
          </div>
          <div
            class="bar"
            role="progressbar"
            aria-label="Bot {i + 1} uptime"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={Math.round((bot.uptime / stats.uptime) * 100)}
          >
            <div style:width="{Math.min(bot.uptime / stats.uptime, 1) * 100}%"></div>
          </div>
          <div class="fits">
            {#each { length: slots }, slot (slot)}
              {@const payload = bot.payloads[slot]?.id}
              <label for="payload-{i}-{slot}">Payload{slots > 1 ? ` ${slot + 1}` : ""}</label>
              <select
                id="payload-{i}-{slot}"
                disabled={!home || (slot > bot.payloads.length)}
                onchange={(event) => refit(i, payload, event.currentTarget.value, slot)}
              >
                <option value="" selected={payload === undefined}>None</option>
                {#each choices(PAYLOAD_IDS, payload) as id (id)}
                  <option value={id} selected={id === payload}>{payloadLine(id)}</option>
                {/each}
              </select>
            {/each}
            {#each { length: guards }, slot (slot)}
              {@const defense = bot.defenses[slot]}
              <label for="defense-{i}-{slot}">Defense{guards > 1 ? ` ${slot + 1}` : ""}</label>
              <select
                id="defense-{i}-{slot}"
                disabled={!home || slot > bot.defenses.length}
                onchange={(event) => refit(i, defense, event.currentTarget.value, slot)}
              >
                <option value="" selected={defense === undefined}>None</option>
                {#each choices(DEFENSE_IDS, defense) as id (id)}
                  <option value={id} selected={id === defense}>{defenseLine(id)}</option>
                {/each}
              </select>
            {/each}
          </div>
          <div class="line">
            <span class="dim">
              hardening {stats.hardening}, stealth {percent(stats.stealth)}{stats.lean === null
                ? ""
                : `, leans on ${DEFENSE_TYPES[stats.lean].toLowerCase()}`}
            </span>
            {#if i > 0}
              <button
                type="button"
                onclick={() => game.send({ kind: "move-bot", botnet: index, bot: i, by: -1 })}
              >
                Move up
              </button>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
    <div class="line">
      <span class="note">
        {#if botnet.bots.length >= slots}
          {nextBot === undefined ? "" : `Command ${nextBot} adds a bot`}
        {:else if !anyRig}
          Boards come from Build-out
        {:else if !home}
          Bots are added at home
        {/if}
      </span>
      <span class="adds">
        {#each rigs as rig (rig.id)}
          <button
            type="button"
            disabled={!home || rig.count === 0 || botnet.bots.length >= slots}
            onclick={() => game.send({ kind: "add-bot", botnet: index, rig: rig.id })}
          >
            Add a {RIGS[rig.id].name.toLowerCase()} ({rig.count})
          </button>
        {/each}
      </span>
    </div>
    <p class="dim">
      The first bot online is hit first. A payload or defense is changed at home; what was fitted
      goes back to the lockers.
    </p>

    <h3>Patches</h3>
    <div class="patch">
      <span id="patch-label">Patch a bot under</span>
      <span class="choices" role="group" aria-labelledby="patch-label">
        {#each PATCH_LEVELS as level (level)}
          <button
            type="button"
            aria-pressed={snapshot.patchAt === level}
            onclick={() => game.send({ kind: "set-patch", share: level })}
          >
            {level === 0 ? "Never" : percent(level)}
          </button>
        {/each}
      </span>
    </div>
    <p class="dim">
      A patch gives back {percent(patchShare(snapshot))} of a bot's uptime, and a bot takes one every
      {PATCH_EVERY_MS / 1000} seconds at most. Hardware makes them; there are
      {count(snapshot.items.patch ?? 0)}.
    </p>
  {/if}

  <h3>Ops levels</h3>
  <p class="dim">
    Floods beat firewalls, exploits beat hardening, lures beat stealth. Each is weak against the
    next: floods against stealth, exploits against firewalls, lures against hardening. Each level
    of a payload type adds {percent(DAMAGE_PER_LEVEL)} to its damage, every two Defense levels take
    {percent(DEFENSE_PER_LEVEL * 2)} off what your bots take, and Command adds bots.
  </p>

  <dl class="skills" aria-label="Ops levels">
    {#each SKILL_IDS as skill (skill)}
      {@const level = skillLevel(snapshot, skill)}
      {@const next = LEVELS.toReachNext(level)}
      <dt>{SKILLS[skill]} {level}</dt>
      <dd class="dim">
        xp {count(Math.floor(snapshot.ops[skill] ?? 0))}{next === null ? "" : ` / ${count(next)}`}
      </dd>
    {/each}
  </dl>
</section>

<style>
  .adds {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-2);
  }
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
  /* a long status wraps beside its button, never the button's own words */
  .line button {
    flex: none;
    white-space: nowrap;
  }
  p,
  h3 {
    margin: 0;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  li {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .bots li {
    padding: var(--space-3);
    border: var(--border);
  }
  .skills,
  .fits {
    margin: 0;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: baseline;
    gap: var(--space-2) var(--space-4);
    font-variant-numeric: tabular-nums;
  }
  .skills dd {
    margin: 0;
    text-align: right;
  }
  .fits select {
    min-width: 0;
    width: 100%;
  }
  .picker {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-3);
  }
  .patch {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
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
  .bar {
    height: var(--space-2);
    background: var(--surface);
  }
  .bar div {
    height: 100%;
    background: var(--accent);
  }
</style>
