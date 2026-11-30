// Starts the server: the built page, the API over the kept posts, and the daily fetch.

import { Database } from "bun:sqlite";
import { serve } from "@sammysul/lsel/server";
import { name } from "../../package.json";
import { api } from "./api.ts";
import { featuredPictures } from "./commons.ts";
import { PORT } from "./config.ts";
import { didYouKnow } from "./dyk.ts";
import { DAY, type Pull, refresh } from "./fetcher.ts";
import { Media } from "./media.ts";
import { Posts } from "./posts.ts";
import { polite } from "./upstream.ts";
import { featured } from "./wikipedia.ts";

// The working directory is the service's state directory on twelve.
const db = new Database("qwerty.sqlite", { create: true, strict: true });
const posts = new Posts(db);
// one queue for all of Wikimedia: about 170 requests a minute, under its 200
const wikimedia = polite(fetch, 350);
const media = new Media(db, "media", wikimedia);

const pulls: Record<string, Pull> = {
  featured: (kept) => featured(wikimedia, (url) => kept.has(url)),
  didYouKnow: (kept) => didYouKnow(wikimedia, kept, new Date()),
  commons: (kept) => featuredPictures(wikimedia, kept, new Date()),
};
const daily = () =>
  refresh(posts, pulls, Date.now).then((added) => console.log("fetched", JSON.stringify(added)));
daily();
setInterval(daily, DAY);

serve({ name, port: PORT, routes: () => api(posts, media) });
