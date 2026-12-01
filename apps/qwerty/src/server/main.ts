// Starts the server: the built page, the API over the kept posts, and the daily fetch and recheck.

import { Database } from "bun:sqlite";
import { serve } from "@sammysul/lsel/server";
import { name } from "../../package.json";
import type { Source } from "../shared/types.ts";
import { aicFetch, related as aicRelated, stillThere as aicStill, boosted } from "./aic.ts";
import { api } from "./api.ts";
import {
  highlights as cmaHighlights,
  related as cmaRelated,
  stillThere as cmaStill,
} from "./cma.ts";
import {
  related as commonsRelated,
  stillThere as commonsStill,
  featuredPictures,
} from "./commons.ts";
import { PORT } from "./config.ts";
import { didYouKnow } from "./dyk.ts";
import {
  images as earthImages,
  related as earthRelated,
  stillThere as earthStill,
} from "./earth.ts";
import { DAY, type Pull, refresh } from "./fetcher.ts";
import {
  related as inaturalistRelated,
  stillThere as inaturalistStill,
  mostFaved,
} from "./inaturalist.ts";
import { Media } from "./media.ts";
import { highlights, related as metRelated, stillThere as metStill } from "./met.ts";
import { More } from "./more.ts";
import { related as nasaRelated, stillThere as nasaStill, pictures } from "./nasa.ts";
import { Posts } from "./posts.ts";
import { type Check, recheck } from "./recheck.ts";
import { polite } from "./upstream.ts";
import {
  featured,
  unusual,
  related as wikipediaRelated,
  stillThere as wikipediaStill,
} from "./wikipedia.ts";

// The working directory is the service's state directory on twelve.
const db = new Database("qwerty.sqlite", { create: true, strict: true });
const posts = new Posts(db);
// one queue for all of Wikimedia: about 170 requests a minute, under its 200
const wikimedia = polite(fetch, 350);
// The Met's stated 80 a second is not what its bot wall allows: 10 a second was blocked after 77
const met = polite(fetch, 1000);
// the Art Institute names no limit, and a daily run is three requests
const aic = aicFetch(polite(fetch, 100));
// Cleveland names no limit either, and a daily run is one request
const cma = polite(fetch, 100);
// NASA Science's WordPress, home to APOD and the Earth Observatory, takes about 10 s a page anyway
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
    ["openaccess-cdn.clevelandart.org", cma],
    ["assets.science.nasa.gov", nasa],
    ["inaturalist-open-data.s3.amazonaws.com", inaturalist],
  ]),
);

const pulls: Record<string, Pull> = {
  featured: (kept) => featured(wikimedia, (url) => kept.has(url)),
  unusual: (kept) => unusual(wikimedia, (url) => kept.has(url)),
  didYouKnow: (kept) => didYouKnow(wikimedia, kept, new Date()),
  commons: (kept) => featuredPictures(wikimedia, kept, new Date()),
  met: (kept) => highlights(met, kept),
  aic: (kept) => boosted(aic, (url) => kept.has(url)),
  cma: (kept) => cmaHighlights(cma, (url) => kept.has(url)),
  nasa: (kept) => pictures(nasa, kept),
  earth: (kept) => earthImages(nasa, kept),
  inaturalist: (kept) => mostFaved(inaturalist, kept),
};
const checks: Record<Source, Check> = {
  wikipedia: (p) => wikipediaStill(wikimedia, p),
  commons: (p) => commonsStill(wikimedia, p),
  met: (p) => metStill(met, p),
  aic: (p) => aicStill(aic, p),
  cma: (p) => cmaStill(cma, p),
  nasa: (p) => nasaStill(nasa, p),
  earth: (p) => earthStill(nasa, p),
  inaturalist: (p) => inaturalistStill(inaturalist, p),
};
async function daily() {
  console.log("fetched", JSON.stringify(await refresh(posts, pulls, Date.now)));
  console.log("rechecked", JSON.stringify(await recheck(posts, checks, Date.now)));
}
daily();
setInterval(daily, DAY);

// "more" asks through the same queues, between the daily fetch's requests
const more = new More(posts, {
  wikipedia: (p) => wikipediaRelated(wikimedia, p),
  commons: (p) => commonsRelated(wikimedia, p),
  met: (p) => metRelated(met, p),
  aic: (p) => aicRelated(aic, p),
  cma: (p) => cmaRelated(cma, p),
  nasa: (p) => nasaRelated(nasa, p),
  earth: (p) => earthRelated(nasa, p),
  inaturalist: (p) => inaturalistRelated(inaturalist, p),
});

serve({ name, port: PORT, routes: () => api(posts, media, more) });
