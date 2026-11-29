<!-- The feed's page; until the post screen exists, the first post's title. -->
<script lang="ts">
import { Page, resource, Status } from "@sammysul/lsel";
import { name, version } from "../../package.json";
import { fetchFeed } from "./lib/api.ts";

const feed = resource((signal) => fetchFeed(signal, "preview0", 0));
</script>

<Page {name} {version}>
  <Status of={feed} waiting="Dealing posts…" />
  <!-- its line is there from the start, so the answer arriving moves nothing -->
  <p class="first">{feed.value?.posts[0]?.title ?? ""}</p>
</Page>

<style>
  .first {
    min-height: 1lh;
    margin: 0;
  }
</style>
