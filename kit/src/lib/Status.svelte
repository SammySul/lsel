<!-- A resource's state in one line: waiting, failed with retry, or how old the answer is. -->
<script lang="ts">
import { clock, when } from "./format.ts";
import { tear } from "./glitch.ts";
import { keys } from "./keys.svelte.ts";
import type { Resource } from "./resource.svelte.ts";
import { scramble } from "./scramble.ts";

interface Props {
  of: Resource<unknown>;
  /** What it waits for, named: "Asking PUBG…", never "Loading…". */
  waiting: string;
  /** `r` asks again after an error; off where retrying can't help. */
  retry?: boolean;
}

let { of, waiting, retry = true }: Props = $props();

const since = (at: number) =>
  new Date(at).toDateString() === new Date().toDateString() ? clock(at) : when(at);

// null is no answer to show, like undefined
const failure = $derived(
  of.error === null
    ? ""
    : `${of.error.replace(/\.$/, "")}.${of.at !== null && of.value != null ? ` Showing results from ${since(of.at)}.` : ""}`,
);

keys(() =>
  retry && of.error !== null
    ? [{ key: "r", label: "Retry", hint: true, run: () => of.reload() }]
    : [],
);
</script>

<!-- sibling live regions: a status that holds an alert is read twice or not at all -->
<div
  class="lsel-status"
  title={of.error !== null ? `${failure}${retry ? " r retries." : ""}` : of.loading ? waiting : undefined}
>
  <p role="status">{#if of.error === null && of.loading}<span class="lsel-appear"><span class="lsel-sr">{waiting}</span><span aria-hidden="true" {@attach scramble(waiting)}></span></span>{/if}</p>
  {#if of.error !== null}
    <p class="error" role="alert" {@attach tear(of.error)}>{failure}{#if retry}{" "}<kbd>r</kbd> retries.{/if}</p>
  {/if}
</div>

<style>
  /* one line kept from the start, the waiting text and the error taking turns on it (DESIGN.md, Layout) */
  .lsel-status {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    color: var(--subtle);
  }
  /* one line, never wrapping: what is cut short is in the title */
  p {
    grid-area: 1 / 1;
    min-height: 1lh;
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .error {
    color: var(--error);
  }
</style>
