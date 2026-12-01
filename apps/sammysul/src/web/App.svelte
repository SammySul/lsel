<!-- The home page: the list of projects, the latest released first. -->
<script lang="ts">
import { day, getJson, List, Page, resource, Status } from "@sammysul/lsel";
import { name, version } from "../../package.json";
import { type Listed, projects } from "../shared/projects.ts";

let selected: string | undefined = $state();

const listed = resource((signal) => getJson<Listed[]>("/api/projects", signal, "sammysul"));
// the hand-kept order if the server can't answer
const shown: readonly Listed[] | undefined = $derived(
  listed.value ?? (listed.error === null ? undefined : projects),
);

function open(project: Listed): void {
  location.assign(project.url);
}
</script>

<Page
  {name}
  sub="Things I've built, and where they run"
  {version}
  source="https://git.sammysul.com/SammySul/lsel/src/branch/main/apps/sammysul"
  fill
>
  {#if shown !== undefined}
    <List items={shown} id={(p) => p.name} bind:selected label="Projects" onopen={open} hint fit>
      {#snippet row(project)}
        <span class="project">
          <a href={project.url}>{project.name}</a>
          <span class="what" title={project.what}>{project.what}</span>
          {#if project.released !== undefined}
            <time class="released lsel-meta" datetime={project.released} title="Latest release">
              {day(Date.parse(project.released))}
            </time>
          {/if}
        </span>
      {/snippet}
      {#snippet empty()}Nothing here yet.{/snippet}
    </List>
  {:else}
    <!-- in the list's place until it comes: the first answer asks Forgejo for every release, and a failure lists them in the kept order, so no retry -->
    <Status of={listed} waiting="Asking Forgejo for the latest releases…" retry={false} />
  {/if}
</Page>

<style>
  .project {
    display: grid;
    grid-template-columns: 14ch minmax(0, 1fr) 7ch;
    column-gap: var(--space-3);
  }
  .released {
    align-self: center;
    text-align: right;
  }
  /* one line in a fitted list: a wrap would change the row count */
  .what {
    overflow: hidden;
    color: var(--subtle);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  @media (max-width: 40rem) {
    .project {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .what {
      grid-row: 2;
      grid-column: 1 / -1;
    }
  }
</style>
