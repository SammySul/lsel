<!-- The page: the reader's shuffle, started over with a new seed when they ask. -->
<script lang="ts">
import { Page } from "@sammysul/lsel";
import { name, version } from "../../package.json";
import Feed from "./Feed.svelte";
import { newSeed, place } from "./lib/prefs.ts";

function reshuffle(): void {
  place.value.shown = 0;
  place.value.seed = newSeed();
}
</script>

<Page {name} {version} fill>
  {#key place.value.seed}<Feed onreshuffle={reshuffle} />{/key}
</Page>
