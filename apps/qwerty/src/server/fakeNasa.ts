// A stand-in for NASA Science's WordPress API over APOD, its page markup trimmed from real pages (checked Dec 1, 2026), for tests only.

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

/** Counts every request; answers in `_envelope`'s shape, a page past the end as WordPress does. */
export function fakeNasa(): { fetch: Fetch; asked: URL[] } {
  const asked: URL[] = [];
  const fetch: Fetch = async (input) => {
    const url = new URL(input);
    asked.push(url);
    const q = url.searchParams;
    const slugs = q.get("slug")?.split(",");
    if (slugs !== undefined) {
      const found = APOD.filter((a) => slugs.some((s) => a.link.endsWith(`/${s}/`)));
      return new Response(JSON.stringify(found), {
        headers: { "Content-Type": "application/json" },
      });
    }
    const search = q.get("search");
    if (search !== null) {
      // WordPress finds posts with every word in their title or content
      const words = search.toLowerCase().split(/\s+/);
      const found = APOD.toReversed().filter((a) =>
        words.every((w) => `${a.title.rendered} ${a.content.rendered}`.toLowerCase().includes(w)),
      );
      return new Response(JSON.stringify(found.slice(0, Number(q.get("per_page") ?? 10))), {
        headers: { "Content-Type": "application/json" },
      });
    }
    const per = Number(q.get("per_page") ?? 10);
    const page = Number(q.get("page") ?? 1);
    const all = q.get("order") === "asc" ? APOD : APOD.toReversed();
    const pages = Math.ceil(all.length / per);
    const body =
      page > pages
        ? { code: "rest_post_invalid_page_number", data: { status: 400 } }
        : all.slice((page - 1) * per, page * per);
    return new Response(
      JSON.stringify({
        body,
        status: page > pages ? 400 : 200,
        headers: { "X-WP-Total": all.length, "X-WP-TotalPages": pages, Allow: "GET" },
      }),
      { headers: { "Content-Type": "application/json" } },
    );
  };
  return { fetch, asked };
}
