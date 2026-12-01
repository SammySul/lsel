// A stand-in for NASA Science's WordPress API over APOD and the Earth Observatory, its page markup trimmed from real pages (checked Dec 1, 2026), for tests only.

import type { Fetch } from "./upstream.ts";

const image = (path: string) =>
  `<div id="" class="hds-media hds-module wp-block-image"><figure class="hds-media-inner hds-cover-wrapper hds-media-ratio-fit "><a href="https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/${path}" target="_blank" rel="noopener noreferrer"><img decoding="async" width="982" height="575" src="https://assets.science.nasa.gov/dynamicimage/assets/science/cds/apod/apod/${path}?w=982&amp;h=575&amp;fit=clip" class="attachment-2048x2048 size-2048x2048" alt="" loading="lazy" /></a></figure></div>`;
const video = (path: string) =>
  `<div id="" class="width-full maxw-full hds-module wp-block-nasa-blocks-video"><video title="" class="video-js video-player vjs-fluid width-full"><source src="https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/${path}" type="video/mp4"></video></div>`;
const row = (label: string, value: string) =>
  `<tr class="media-detail-hero__meta-row">
 <th scope="row" class="label padding-y-1">${label}</th>
 <td class="p-sm padding-y-1">
 ${value} </td>
 </tr>`;

const article = (
  slug: string,
  title: string,
  media: string,
  explanation: string,
  credit: [string, string],
) => ({
  link: `https://science.nasa.gov/image-article/${slug}/`,
  title: { rendered: title },
  content: {
    rendered: `<div id="" class="hds-media-detail-hero nasa-gb-align-wide wp-block-nasa-blocks-media-detail-hero"> <div class="grid-container grid-container-block padding-x-0">
 <p class="p-md margin-top-0 margin-bottom-3 media-detail-hero__subtext">
 <a href="/apod/archive/">Discover the cosmos!</a> Each day a different image or photograph of our fascinating universe is featured. </p>
 <div class="media-detail-hero__media margin-bottom-6">
 ${media} </div>
 <h1 class="display-48 margin-top-0 margin-bottom-3">${title.replace(/^.* (&#8211;|–) /, "")}</h1>
 <div class="grid-row media-detail-hero__content-row">
 <p class="p-md margin-0 media-detail-hero__description">
 ${explanation} </p>
 <table class="media-detail-hero__meta-table width-full">
 <tbody>
 ${row("Date", "a date")}
 ${row(...credit)}
 ${row("Authors &amp; editors:", "Robert Nemiroff, Jerry Bonnell")}
 ${row("A service of:", '<a href="https://science.gsfc.nasa.gov/astrophysics/">ASD</a> at <a href="https://www.nasa.gov/">NASA</a> / GSFC')}
 </tbody>
 </table></div></div>`,
  },
});

/** Oldest first, as the backfill asks for them. */
export const APOD = [
  article(
    "apod-1999-july-25-the-cygnus-loop",
    "APOD: 1999 July 25 &#8211; The Cygnus Loop",
    image("1999/july/cygnusloop_hst.jpg"),
    '<strong>Explanation:</strong> Shock waves from a <a href="https://apod.nasa.gov/apod/supernova.html">supernova</a> explosion plow through space .',
    ["Credit", 'Credit: J. Hester ( <a href="http://www.asu.edu/">ASU</a> ), NASA'],
  ),
  article(
    "apod-1999-july-27-hawaii",
    "APOD: 1999 July 27 &#8211; Hawaii",
    image("1999/july/hawaii_sts26.jpg"),
    "<strong>Explanation:</strong> Aloha ! The Hawaiian Island archipelago is visible in this photo .",
    ["Credit", "Credit STS-26 Crew, NASA"],
  ),
  article(
    "apod-1999-july-26-noctilucent-clouds",
    "APOD: 1999 July 26 &#8211; Noctilucent Clouds",
    image("1999/july/nlc_parviainen.jpg"),
    "<strong>Explanation:</strong> Sometimes it&#8217;s night on the ground but day in the air.",
    ["Credit", "Credit &amp; Copyright: Pekka Parviainen ( NCWG / U. Colorado )"],
  ),
  article(
    "apod-1999-september-16-the-incredible-expanding-cats-eye",
    "APOD: 1999 September 16 &#8211; The Incredible Expanding Cats Eye",
    image("1999/september/catseye_hst.jpg"),
    "<strong>Explanation:</strong> The Cat&#8217;s Eye Nebula is expanding.",
    ["Credit", "Credit: Arsen R. Hajian (USNO), Yervant Terzian (Cornell)"],
  ),
  article(
    "apod-2026-february-7-crescent-enceladus",
    "APOD: 2026 February 7 &#8211; Crescent Enceladus",
    image("2026/february/crescent_enceladus.jpg"),
    "<strong>Explanation:</strong> Enceladus is a crescent in this view from Cassini.",
    ["Credit:", "Cassini Imaging Team, SSI, JPL, ESA, NASA"],
  ),
  article(
    "apod-2026-october-16-chasing-the-international-space-station",
    "APOD: 2026 October 16 – Chasing the International Space Station",
    video("2026/october/CRS35-Holland30s1080p.mp4"),
    "<strong>Explanation:</strong> Blasting into the predawn sky on Tuesday, a Falcon 9 heads for orbit.",
    ["Video Credit:", "Eric Holland"],
  ),
  article(
    "apod-2026-october-27-noctilucent-clouds-over-sweden",
    "APOD: 2026 October 27 &#8211; Noctilucent Clouds over Sweden",
    image("2026/october/NocClouds_Hofer_6048.jpg"),
    "<strong>Explanation: </strong>Sometimes it&#8217;s night on the ground but day in the air.",
    [
      "Credit &amp; Copyright",
      '<a href="mailto:vh">V. Höfer</a>, D. Večerník &amp; B. Večerníková',
    ],
  ),
  article(
    "apod-2026-november-5-enceladus-in-silhouette",
    "APOD: 2026 November 5 – Enceladus in Silhouette",
    image("2026/november/PIA17144EnceladusPandora.png"),
    '<strong>Explanation:</strong> One of our Solar System&#8217;s most <a href="https://science.nasa.gov/image-article/apod-2014-september-19-potentially-habitable-moons/">tantalizing</a> worlds, Enceladus is backlit by the Sun. Pandora is faintly lit by Saturnlight.<br><br><br><strong>Tomorrow&#8217;s picture: </strong>pixels in space',
    [
      "Credit:",
      '<a href="https://ciclops.org/">Cassini Imaging Team</a>, <a href="https://www.spacescience.org/">SSI</a>, <a href="https://www.jpl.nasa.gov/">JPL</a>, <a href="https://www.esa.int/">ESA</a>, <a href="https://www.nasa.gov/">NASA</a>',
    ],
  ),
];

const eoImage = (path: string) =>
  `<div id="" class="hds-media hds-module wp-block-image"><div class="margin-left-auto margin-right-auto nasa-block-align-wide"><div class="hds-media-wrapper margin-left-auto margin-right-auto"><figure class="hds-media-inner hds-cover-wrapper hds-media-ratio-fit "><a href="https://assets.science.nasa.gov/content/dam/science/esd/eo/images/iotd/${path}" target="_blank" rel="noopener noreferrer"><img fetchpriority="high" decoding="async" width="1440" height="1199" src="https://assets.science.nasa.gov/dynamicimage/assets/science/esd/eo/images/iotd/${path}?w=1440&amp;h=1199&amp;fit=clip" class="attachment-2048x2048 size-2048x2048" alt="" /></a></figure><figcaption class="hds-caption padding-y-2"><div class="hds-caption-text p-sm margin-0">A caption under the image.</div><div class="hds-credits">NASA Earth Observatory</div></figcaption></div></div></div>`;
const eoVideo = (path: string) =>
  `<div id="" class="hds-media hds-module wp-block-video"><figure class="hds-media-inner"><video controls src="https://assets.science.nasa.gov/content/dam/science/esd/eo/images/iotd/${path}"></video></figure></div>`;
const paragraph = (html: string) => `<p class="wp-block-paragraph">${html}</p>\n\n\n\n`;
// the site's own navigation comes first in every page, with no image in it
const NAV = `<div id="" class="hds-module hds-module-full alignfull wp-block-nasa-blocks-secondary-navigation"><nav class="usa-breadcrumb" aria-label="Breadcrumbs"><a href="https://science.nasa.gov/earth/earth-observatory">Earth Observatory</a></nav></div>`;

const story = (slug: string, title: string, media: string, paragraphs: readonly string[]) => ({
  link: `https://science.nasa.gov/earth/earth-observatory/${slug}/`,
  title: { rendered: title },
  content: {
    rendered: `${NAV} ${media}\n\n\n${paragraphs.map(paragraph).join("")}<div class="hds-featured-file-list"><h2 class="heading-22"> Downloads </h2></div>`,
  },
});

/** Oldest first, as the backfill asks for them. */
export const EARTH = [
  story(
    "georgias-pecan-belt",
    "Georgia&#8217;s Pecan Belt",
    eoImage("2026/georgias-pecan-belt/georgiapecans_oli_20261023.jpg"),
    [
      "From the star of its namesake pie, the pecan hangs from the branches of <em>Carya illinoinensis</em>.",
      "<em>Pecan orchards share the landscape with fields of peanuts.</em>",
      'The <a href="https://science.nasa.gov/mission/landsat/oli/">OLI</a> on Landsat 8 captured this image.',
      '<em>NASA Earth Observatory images by Lauren Dauphin, using Landsat data from the <a href="http://earthexplorer.usgs.gov/" rel="noopener">U.S. Geological Survey</a>. Story by Kathryn Hansen.</em>',
    ],
  ),
  story(
    "alpenglow-bathes-himalayas-in-gold",
    "Alpenglow Bathes Himalayas in Gold",
    eoImage("2026/alpenglow/iss075e267074.jpg"),
    [
      "An astronaut photographed the peaks at sunset.",
      "<em>Astronaut photograph ISS075-E-267074&nbsp;was acquired on November 13, 2026, with an iPhone 17 Pro Max. It is provided by the ISS Crew Earth Observations Facility. Caption by Sara Schmidt.</em>",
    ],
  ),
  story(
    "el-nino-rains-paint-the-atacama",
    "El Niño Rains Paint the Atacama",
    eoImage("2026/atacama/atacamabloom_oli_20260914.jpg"),
    [
      "Parts of the Atacama Desert turned red-purple.",
      "<em>NASA Earth Observatory images by Michala Garrison, using Landsat data from the U.S. Geological Survey. Photos by Matías Pérez-Evens, Universidad Católica de Valparaíso. Story by Adam Voiland.</em>",
    ],
  ),
  story("a-port-from-above", "A Port From Above", eoImage("2026/port/port_wv3_20260101.jpg"), [
    "Ships crowd a harbor.",
    "<em>NASA Earth Observatory image by Wanmei Liang, using data &copy; 2026 Maxar Technologies. Story by Emily Cassidy.</em>",
  ]),
  story("a-storm-in-motion", "A Storm in Motion", eoVideo("2026/storm/storm.mp4"), [
    "Clouds swirl over the Pacific.",
    "<em>NASA Earth Observatory video by Lauren Dauphin. Story by Adam Voiland.</em>",
  ]),
];

/** Counts every request; answers in `_envelope`'s shape, a page past the end as WordPress does. */
export function fakeNasa(): { fetch: Fetch; asked: URL[] } {
  const asked: URL[] = [];
  const fetch: Fetch = async (input) => {
    const url = new URL(input);
    asked.push(url);
    const q = url.searchParams;
    // APOD is the image-article type; the Earth Observatory is plain posts
    const pages = url.pathname.endsWith("/posts") ? EARTH : APOD;
    const slugs = q.get("slug")?.split(",");
    if (slugs !== undefined) {
      const found = pages.filter((a) => slugs.some((s) => a.link.endsWith(`/${s}/`)));
      return new Response(JSON.stringify(found), {
        headers: { "Content-Type": "application/json" },
      });
    }
    const search = q.get("search");
    if (search !== null) {
      // WordPress finds posts with every word in their title or content
      const words = search.toLowerCase().split(/\s+/);
      const found = pages
        .toReversed()
        .filter((a) =>
          words.every((w) => `${a.title.rendered} ${a.content.rendered}`.toLowerCase().includes(w)),
        );
      return new Response(JSON.stringify(found.slice(0, Number(q.get("per_page") ?? 10))), {
        headers: { "Content-Type": "application/json" },
      });
    }
    const per = Number(q.get("per_page") ?? 10);
    const page = Number(q.get("page") ?? 1);
    const all = q.get("order") === "asc" ? pages : pages.toReversed();
    const last = Math.ceil(all.length / per);
    const body =
      page > last
        ? { code: "rest_post_invalid_page_number", data: { status: 400 } }
        : all.slice((page - 1) * per, page * per);
    return new Response(
      JSON.stringify({
        body,
        status: page > last ? 400 : 200,
        headers: { "X-WP-Total": all.length, "X-WP-TotalPages": last, Allow: "GET" },
      }),
      { headers: { "Content-Type": "application/json" } },
    );
  };
  return { fetch, asked };
}
