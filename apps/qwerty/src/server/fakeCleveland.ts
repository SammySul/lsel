// A stand-in for the Cleveland Museum of Art's open access API in its real shape (checked Dec 1, 2026), for tests only.

import type { Fetch } from "./upstream.ts";

const work = (accession: string, over: Record<string, unknown>) => ({
  id: Number(accession.replace(".", "")),
  accession_number: accession,
  share_license_status: "CC0",
  title: "",
  creation_date: null as string | null,
  technique: null as string | null,
  culture: [] as string[],
  type: "Painting",
  department: "American Painting and Sculpture",
  creators: [] as { description: string }[],
  did_you_know: null as string | null,
  description: null as string | null,
  is_highlight: false,
  url: `https://clevelandart.org/art/${accession}`,
  images: {
    web: {
      url: `https://openaccess-cdn.clevelandart.org/${accession}/${accession}_web.jpg`,
      width: "939",
      height: "893",
      filesize: "175673",
      filename: `${accession}_web.jpg`,
    },
  } as Record<string, unknown> | null,
  ...over,
});
const eakins = [{ description: "Thomas Eakins (American, 1844–1916)" }];

export const WORKS = [
  work("1927.1984", {
    title: "The Biglin Brothers Turning the Stake",
    creators: eakins,
    is_highlight: true,
    creation_date: "1873",
    did_you_know:
      "Rowing was among the most popular spectator sports in the U.S. during the 1870s.",
    description: "The <em>Biglin brothers</em> were the era&#8217;s best oarsmen.",
  }),
  work("1930.331", {
    title: "Nataraja, Shiva as the Lord of Dance",
    culture: ["South India, Tamil Nadu, Chola period (900–1200s)"],
    type: "Sculpture",
    department: "Indian and Southeast Asian Art",
    is_highlight: true,
    creation_date: "c. 1000",
    technique: "bronze",
  }),
  work("1925.1", {
    title: "A Copyrighted Highlight",
    share_license_status: "Copyrighted",
    is_highlight: true,
    did_you_know: "Not ours to show.",
  }),
  work("1925.2", { title: "A Highlight With No Picture", is_highlight: true, images: null }),
  work("1934.1", {
    title: "Photographs of a Standing Male",
    creators: eakins,
    creation_date: "1883",
    technique: "albumen print",
  }),
  work("1950.2", {
    title: "Standing Buddha",
    culture: ["India, Kashmir"],
    type: "Sculpture",
    department: "Indian and Southeast Asian Art",
  }),
];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Only the fields asked for, as the API answers. */
const pick = (w: Record<string, unknown>, fields: string | null) =>
  fields === null
    ? w
    : Object.fromEntries(fields.split(",").map((f) => [f, w[f] ?? null] as const));

/** Counts every request; its search filters as the real one does, by substring for names. */
export function fakeCleveland(): { fetch: Fetch; asked: URL[] } {
  const asked: URL[] = [];
  const fetch: Fetch = async (input) => {
    const url = new URL(input);
    asked.push(url);
    const q = url.searchParams;
    const accession = url.pathname.match(/\/artworks\/([\d.]+)$/)?.[1];
    if (accession !== undefined) {
      const w = WORKS.find((x) => x.accession_number === accession);
      return w === undefined
        ? json({ detail: "Not Found" }, 404)
        : json({ data: pick(w, q.get("fields")) });
    }
    const like = (key: string, value: string) =>
      value.toLowerCase().includes((q.get(key) ?? "").toLowerCase());
    const found = WORKS.filter(
      (w) =>
        (q.get("highlight") !== "1" || w.is_highlight) &&
        (q.get("cc0") !== "1" || w.share_license_status === "CC0") &&
        (q.get("has_image") !== "1" || w.images !== null) &&
        (q.get("artists") === null || w.creators.some((c) => like("artists", c.description))) &&
        like("type", w.type) &&
        like("department", w.department),
    );
    const limit = Number(q.get("limit") ?? 1000);
    return json({
      info: { total: found.length, parameters: Object.fromEntries(q) },
      data: found.slice(0, limit).map((w) => pick(w, q.get("fields"))),
    });
  };
  return { fetch, asked };
}
