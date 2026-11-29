// Starts the server: the built page, the API over the kept posts, and the daily fetch.

import { Database } from "bun:sqlite";
import { serve } from "@sammysul/lsel/server";
import { name } from "../../package.json";
import { api } from "./api.ts";
import { PORT } from "./config.ts";
import { DAY, refresh } from "./fetcher.ts";
import { Media } from "./media.ts";
import { Posts } from "./posts.ts";
import { featured } from "./wikipedia.ts";

// The working directory is the service's state directory on twelve.
const db = new Database("qwerty.sqlite", { create: true, strict: true });
const posts = new Posts(db);
const media = new Media(db, "media", fetch);

const pulls = { wikipedia: (has: (url: string) => boolean) => featured(fetch, has) };
const daily = () =>
  refresh(posts, pulls, Date.now).then((added) => console.log("fetched", JSON.stringify(added)));
daily();
setInterval(daily, DAY);

serve({ name, port: PORT, routes: () => api(posts, media) });
