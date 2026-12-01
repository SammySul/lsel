// A stand-in for iNaturalist's v2 API in its real shapes (checked Dec 1, 2026), for tests only.

import type { Fetch } from "./upstream.ts";

const photo = (id: number, license_code: string | null) => ({
  id,
  url: `https://inaturalist-open-data.s3.amazonaws.com/photos/${id}/square.jpeg`,
  license_code,
});

const FROSTED_PHOENIX = {
  uuid: "d15c8e11-649f-4fa0-907c-f39f323f8d2d",
  id: 202565126,
  uri: "https://www.inaturalist.org/observations/202565126",
  user: { id: 5041202, login: "pav_johnsson", name: "Pav Johnsson" },
  taxon: {
    id: 398171,
    name: "Titanomis sisyrota",
    rank: "species",
    preferred_common_name: "Frosted Phoenix",
  },
  photos: [photo(357771622, "cc-by"), photo(361512103, "cc-by")],
};

/** Most faved first. */
export const OBSERVATIONS = [
  FROSTED_PHOENIX,
  {
    uuid: "b76fd6cd-1ef3-47d5-951d-3a2e4fcd3ed7",
    id: 34107659,
    uri: "https://www.inaturalist.org/observations/34107659",
    user: { id: 117614, login: "dhfischer", name: "" },
    taxon: { id: 321235, name: "Macrocilix maia", rank: "species" },
    photos: [photo(53637930, "cc0")],
  },
  {
    uuid: "016d2a01-145d-4f25-9e29-2f5568e196f7",
    id: 137370445,
    uri: "https://www.inaturalist.org/observations/137370445",
    user: { id: 4488038, login: "luca_dt", name: "Luca Davenport-Thomas" },
    taxon: { id: 1238899, name: "Bassia bassensis", rank: "species" },
    photos: [
      photo(234592208, "cc-by-nc"),
      {
        ...photo(234592300, "cc-by"),
        url: "https://inaturalist-open-data.s3.amazonaws.com/photos/234592300/square.gif",
      },
      photo(234592351, "cc-by-sa"),
    ],
  },
  {
    uuid: "aa11",
    id: 5,
    uri: "https://www.inaturalist.org/observations/5",
    user: { id: 1, login: "someone", name: null },
    taxon: { id: 1238899, name: "Bassia bassensis", rank: "species" },
    photos: [photo(6, "cc-by-nc"), photo(7, null)],
  },
  {
    uuid: "aa12",
    id: 8,
    uri: "https://www.inaturalist.org/observations/8",
    user: { id: 1, login: "someone", name: null },
    taxon: { id: 9, name: "Unsummed", rank: "genus", preferred_common_name: "No Summary" },
    photos: [photo(10, "cc-by")],
  },
];

const PSYCHIDAE = [
  { id: 47120, rank: "phylum" },
  { id: 47157, rank: "order" },
  { id: 61415, rank: "family" },
];

/** Not in the top: found only by asking for a family. */
export const FAMILY_ONLY = [
  {
    ...FROSTED_PHOENIX,
    uuid: "aa20",
    id: 253798086,
    uri: "https://www.inaturalist.org/observations/253798086",
  },
  {
    uuid: "aa21",
    id: 46807752,
    uri: "https://www.inaturalist.org/observations/46807752",
    user: { id: 2, login: "bagworms", name: "Bag Worms" },
    taxon: {
      id: 500,
      name: "Hyalarcta huebneri",
      rank: "species",
      preferred_common_name: "Leaf Case Moth",
    },
    photos: [photo(46807, "cc-by")],
  },
];

export const TAXA: Record<
  number,
  { id: number; name: string; wikipedia_summary: string | null; ancestors?: typeof PSYCHIDAE }
> = {
  398171: {
    id: 398171,
    name: "Titanomis sisyrota",
    wikipedia_summary:
      "<i><b>Titanomis</b></i> is a genus of moth containing the single species <i><b>Titanomis sisyrota</b></i>, the <b>Frosted Phoenix</b>, which is only known from New Zealand.",
    ancestors: PSYCHIDAE,
  },
  500: {
    id: 500,
    name: "Hyalarcta huebneri",
    wikipedia_summary: "<i>Hyalarcta huebneri</i> is a moth of the family Psychidae.",
    ancestors: PSYCHIDAE,
  },
  321235: {
    id: 321235,
    name: "Macrocilix maia",
    wikipedia_summary: "<i><b>Macrocilix maia</b></i> is a moth in the Drepanidae family.",
  },
  1238899: {
    id: 1238899,
    name: "Bassia bassensis",
    wikipedia_summary: "<i>Bassia bassensis</i> is a species of salp.",
  },
  9: { id: 9, name: "Unsummed", wikipedia_summary: null },
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Counts every request; refuses pages past its 10,000th result as iNaturalist does. */
export function fakeInaturalist(): { fetch: Fetch; asked: URL[] } {
  const asked: URL[] = [];
  const fetch: Fetch = async (input) => {
    const url = new URL(input);
    asked.push(url);
    const q = url.searchParams;
    if (url.pathname === "/v2/observations") {
      const id = q.get("id");
      if (id !== null) {
        const results = OBSERVATIONS.filter((o) => `${o.id}` === id).map(({ uuid, taxon }) => ({
          uuid,
          taxon: { id: taxon.id },
        }));
        return json({ total_results: results.length, page: 1, per_page: 30, results });
      }
      const family = q.get("taxon_id");
      if (family !== null) {
        const results = [FROSTED_PHOENIX, ...FAMILY_ONLY].filter((o) =>
          TAXA[o.taxon.id]?.ancestors?.some((a) => `${a.id}` === family),
        );
        return json({ total_results: results.length, page: 1, per_page: 30, results });
      }
      const per = Number(q.get("per_page") ?? 30);
      const page = Number(q.get("page") ?? 1);
      if (per * page > 10000) {
        return json({ status: "500", errors: [{ message: "Result window is too large" }] }, 500);
      }
      const results = OBSERVATIONS.slice((page - 1) * per, page * per);
      return json({ total_results: 27550456, page, per_page: per, results });
    }
    const taxa = url.pathname.match(/^\/v2\/taxa\/([\d,]+)$/)?.[1];
    if (taxa !== undefined) {
      const results = taxa.split(",").flatMap((id) => TAXA[Number(id)] ?? []);
      return json({ total_results: results.length, page: 1, per_page: 30, results });
    }
    return new Response("unknown fake request", { status: 404 });
  };
  return { fetch, asked };
}
