// Starts the server: the built page, the API over the kept posts, and the daily fetch.

import { Database } from "bun:sqlite";
import { serve } from "@sammysul/lsel/server";
import { name } from "../../package.json";
import { aicFetch, related as aicRelated, boosted } from "./aic.ts";
import { api } from "./api.ts";
import { related as commonsRelated, featuredPictures } from "./commons.ts";
import { PORT } from "./config.ts";
import { didYouKnow } from "./dyk.ts";
import { DAY, type Pull, refresh } from "./fetcher.ts";
import { related as inaturalistRelated, mostFaved } from "./inaturalist.ts";
import { Media } from "./media.ts";
import { highlights, related as metRelated } from "./met.ts";
import { More } from "./more.ts";
import { related as nasaRelated, pictures } from "./nasa.ts";
import { Posts } from "./posts.ts";
import { polite } from "./upstream.ts";
import { featured, related as wikipediaRelated } from "./wikipedia.ts";

// The working directory is the service's state directory on twelve.
const db = new Database("qwerty.sqlite", { create: true, strict: true });
const posts = new Posts(db);
// one queue for all of Wikimedia: about 170 requests a minute, under its 200
const wikimedia = polite(fetch, 350);
// The Met's stated 80 a second is not what its bot wall allows: 10 a second was blocked after 77
const met = polite(fetch, 1000);
// the Art Institute names no limit, and a daily run is three requests
const aic = aicFetch(polite(fetch, 100));
// NASA Science's WordPress takes about 10 s a page anyway
const nasa = polite(fetch, 1000);
// iNaturalist asks for about one request a second
const inaturalist = polite(fetch, 1000);
const media = new Media(
  db,
  "media",
  new Map([
    ["upload.wikimedia.org", wikimedia],
    ["thumb.wikimedia.org", wikimedia],
    ["images.metmuseum.org", met],
    ["www.artic.edu", aic],
    ["assets.science.nasa.gov", nasa],
    ["inaturalist-open-data.s3.amazonaws.com", inaturalist],
  ]),
);

const pulls: Record<string, Pull> = {
  featured: (kept) => featured(wikimedia, (url) => kept.has(url)),
  didYouKnow: (kept) => didYouKnow(wikimedia, kept, new Date()),
  commons: (kept) => featuredPictures(wikimedia, kept, new Date()),
  met: (kept) => highlights(met, kept),
  aic: (kept) => boosted(aic, (url) => kept.has(url)),
  nasa: (kept) => pictures(nasa, kept),
  inaturalist: (kept) => mostFaved(inaturalist, kept),
};
const daily = () =>
  refresh(posts, pulls, Date.now).then((added) => console.log("fetched", JSON.stringify(added)));
daily();
setInterval(daily, DAY);

// "more" asks through the same queues, between the daily fetch's requests
const more = new More(posts, {
  wikipedia: (p) => wikipediaRelated(wikimedia, p),
  commons: (p) => commonsRelated(wikimedia, p),
  met: (p) => metRelated(met, p),
  aic: (p) => aicRelated(aic, p),
  nasa: (p) => nasaRelated(nasa, p),
  inaturalist: (p) => inaturalistRelated(inaturalist, p),
});

serve({ name, port: PORT, routes: () => api(posts, media, more) });
