// A stand-in for Commons' API in its real shape (checked Nov 30, 2026), for tests only.

import type { Fetch } from "./upstream.ts";

interface FakePicture {
  /** When it joined the featured category. */
  added: string;
  mediatype?: string;
  name?: string;
  description?: string | Record<string, string>;
  artist?: string;
  license: string;
  /** Its featured categories besides the one all share, as Commons lists them (hidden). */
  featured?: string[];
}

// newest first, as the category is asked for
export const PICTURES: Record<string, FakePicture> = {
  "File:Greater flamingos in Lake Maharlou.jpg": {
    added: "2026-11-29T20:00:00Z",
    name: "Greater flamingos in Lake Maharlou",
    description: {
      fa: "نمای هوایی",
      en: 'An aerial view of <a href="x">flamingos</a> &amp; their lake.',
      _type: "lang",
    },
    artist: '<a href="//commons.wikimedia.org/wiki/User:Hossein">Hossein pourakbarian</a>',
    license: "CC BY-SA 4.0",
    featured: ["Featured pictures by User:Hossein", "Featured pictures of birds"],
  },
  "File:Alaska peaks.jpg": {
    added: "2026-11-20T10:00:00Z",
    description: "Alaska, Chugach mountains",
    license: "CC0",
    featured: ["Featured pictures by User:Hossein"],
  },
  "File:Saalkirche Wülflingen.jpg": {
    added: "2026-11-10T10:00:00Z",
    name: "Saalkirche Wülflingen",
    description: { de: "Katholische Filialkirche St. Leonhard", _type: "lang" },
    license: "CC BY-SA 4.0",
  },
  "File:Launch.webm": {
    added: "2026-10-01T10:00:00Z",
    mediatype: "VIDEO",
    description: "A rocket launch",
    license: "CC BY 4.0",
    featured: ["Featured pictures of birds"],
  },
  "File:Old map.png": {
    added: "2026-09-01T10:00:00Z",
    name: "Old map",
    mediatype: "DRAWING",
    description: "A map of the Edo period",
    artist: "Unknown cartographer",
    license: "Public domain",
    featured: ["Featured pictures of birds"],
  },
  "File:Logo.svg": {
    added: "2026-08-01T10:00:00Z",
    description: "A logo",
    license: "GFDL",
  },
};

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });

const meta = (value: string | Record<string, string> | undefined) =>
  value === undefined ? {} : { value, source: "commons-desc-page" };

const page = (title: string, p: FakePicture) => {
  const file = title.replace(/^File:/, "").replaceAll(" ", "_");
  const extmetadata = Object.fromEntries(
    Object.entries({
      ObjectName: p.name,
      ImageDescription: p.description,
      Artist: p.artist,
      LicenseShortName: p.license,
    }).flatMap(([k, v]) => (v === undefined ? [] : [[k, meta(v)]])),
  );
  return {
    ns: 6,
    title,
    imagerepository: "local",
    imageinfo: [
      {
        thumburl: `https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/${file}/1280px-${file}?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail`,
        thumbwidth: 1280,
        thumbheight: 719,
        url: `https://upload.wikimedia.org/wikipedia/commons/1/1c/${file}`,
        descriptionurl: `https://commons.wikimedia.org/wiki/${encodeURI(`File:${file}`)}`,
        mediatype: p.mediatype ?? "BITMAP",
        extmetadata,
      },
    ],
  };
};

/** Two files an answer from the big category, so a test sees the continuation, as many as asked from the others; counts every request. */
export function fakeCommons(): { fetch: Fetch; asked: URL[] } {
  const asked: URL[] = [];
  const fetch: Fetch = async (input) => {
    const url = new URL(input);
    asked.push(url);
    const q = url.searchParams;
    if (url.hostname !== "commons.wikimedia.org") {
      return new Response("unknown fake request", { status: 404 });
    }
    if (q.get("prop") === "categories") {
      const title = (q.get("titles") ?? "").replaceAll("_", " ");
      const cats = [
        "Featured pictures on Wikimedia Commons",
        "Featured pictures on Wikipedia, Persian",
        ...(PICTURES[title]?.featured ?? []),
      ];
      const categories = cats.map((c) => ({ ns: 14, title: `Category:${c}`, hidden: true }));
      return json({ batchcomplete: true, query: { pages: [{ ns: 6, title, categories }] } });
    }
    if (q.get("titles") !== null && q.get("generator") === null) {
      const pages = (q.get("titles") ?? "").split("|").map((t) => {
        const title = t.replaceAll("_", " ");
        const p = PICTURES[title];
        return p === undefined ? { ns: 6, title, missing: true } : page(title, p);
      });
      return json({ batchcomplete: true, query: { pages } });
    }
    const category = (q.get("gcmtitle") ?? "").replace(/^Category:/, "").replaceAll("_", " ");
    const end = q.get("gcmend");
    const all = Object.entries(PICTURES).filter(
      ([, p]) =>
        (category === "Featured pictures on Wikimedia Commons" || p.featured?.includes(category)) &&
        (end === null || p.added >= end),
    );
    const from = Number(q.get("gcmcontinue") ?? 0);
    const size =
      category === "Featured pictures on Wikimedia Commons" ? 2 : Number(q.get("gcmlimit"));
    const run = all.slice(from, from + size);
    const more = from + size < all.length;
    return json({
      batchcomplete: true,
      ...(more
        ? { continue: { gcmcontinue: String(from + size), continue: "gcmcontinue||" } }
        : {}),
      ...(run.length === 0 ? {} : { query: { pages: run.map(([t, p]) => page(t, p)) } }),
    });
  };
  return { fetch, asked };
}
