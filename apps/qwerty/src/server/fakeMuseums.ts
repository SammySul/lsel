// Stand-ins for The Met's and the Art Institute's APIs in their real shapes (checked Nov 30, 2026), for tests only.

import type { Fetch } from "./upstream.ts";

const met = (id: number, over: Record<string, unknown>) => ({
  objectID: id,
  isHighlight: true,
  isPublicDomain: true,
  primaryImage: `https://images.metmuseum.org/CRDImages/ad/original/DT${id}.jpg`,
  primaryImageSmall: `https://images.metmuseum.org/CRDImages/ad/web-large/DT${id}.jpg`,
  objectURL: `https://www.metmuseum.org/art/collection/search/${id}`,
  title: "",
  artistDisplayName: "",
  artistDisplayBio: "",
  culture: "",
  objectDate: "",
  medium: "",
  department: "The American Wing",
  ...over,
});

export const MET: Record<number, ReturnType<typeof met>> = {
  10065: met(10065, {
    title: "Repose",
    artistDisplayName: "John White Alexander",
    artistDisplayBio: "American, Allegheny, Pennsylvania 1856–1915 New York",
    culture: "American",
    objectDate: "1895",
    medium: "Oil on canvas",
  }),
  10127: met(10127, {
    title: "Ernesta (Child with Nurse)",
    isPublicDomain: false,
    primaryImage: "",
    primaryImageSmall: "",
    artistDisplayName: "Cecilia Beaux",
  }),
  544442: met(544442, {
    title: "Hippopotamus",
    culture: "Egyptian",
    objectDate: "ca. 1961–1878 B.C.",
    medium: "Faience",
  }),
};
// listed by the search, gone when asked for
const MET_GONE = 999999999;

const aic = (id: number, over: Record<string, unknown>) => ({
  _score: 1000 - id,
  id,
  title: "",
  artist_display: null,
  date_display: null,
  medium_display: null,
  description: null,
  short_description: null,
  image_id: `img-${id}`,
  is_public_domain: true,
  ...over,
});

export const AIC = [
  aic(28560, {
    title: "The Bedroom",
    artist_display: "Vincent van Gogh (Dutch, 1853–1890)",
    date_display: "1889",
    description:
      "<p>Perhaps the most famous depiction of a bedroom in Western art history.</p>\n<p>It is the second version.</p>\n",
    short_description: "Van Gogh moved into his own home in Arles.",
  }),
  aic(21023, {
    title: "Buddha Shakyamuni Seated in Meditation (Dhyanamudra)",
    artist_display: "India\nNagapattinam, Tamil Nadu",
    short_description: "Seated in a posture called the lotus.",
  }),
  aic(111628, {
    title: "Nighthawks",
    artist_display: "Edward Hopper (American, 1882–1967)",
    date_display: "1942",
    medium_display: "Oil on canvas",
  }),
  aic(5, { title: "No picture", image_id: null }),
];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Counts every request; the Art Institute refuses one without AIC-User-Agent, as Cloudflare does. */
export function fakeMuseums(): { fetch: Fetch; asked: URL[] } {
  const asked: URL[] = [];
  const fetch: Fetch = async (input, init) => {
    const url = new URL(input);
    asked.push(url);
    const q = url.searchParams;
    if (url.hostname === "collectionapi.metmuseum.org") {
      if (url.pathname.endsWith("/v1.1/search")) {
        const ids = [...Object.keys(MET).map(Number), MET_GONE];
        const offset = Number(q.get("offset") ?? 0);
        const limit = Number(q.get("limit") ?? 100);
        return json({ total: ids.length, objectIDs: ids.slice(offset, offset + limit) });
      }
      const id = Number(url.pathname.split("/").at(-1));
      const thing = MET[id];
      return thing === undefined
        ? json({ message: "ObjectID not found" }, 404)
        : json({ ...thing, metadataDate: "2025-12-02T04:52:41.85Z" });
    }
    if (url.hostname === "api.artic.edu") {
      if (!new Headers(init?.headers).has("AIC-User-Agent")) {
        return new Response("<html>Just a moment...</html>", { status: 403 });
      }
      const limit = Number(q.get("limit") ?? 10);
      const page = Number(q.get("page") ?? 1);
      const total_pages = Math.ceil(AIC.length / limit);
      return json({
        preference: null,
        pagination: {
          total: AIC.length,
          limit,
          offset: (page - 1) * limit,
          total_pages,
          current_page: page,
        },
        data: AIC.slice((page - 1) * limit, page * limit),
        info: { license_text: "The `description` field … CC-By …", version: "1.16" },
      });
    }
    return new Response("unknown fake request", { status: 404 });
  };
  return { fetch, asked };
}
