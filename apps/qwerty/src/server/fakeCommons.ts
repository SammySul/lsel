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
  },
  "File:Alaska peaks.jpg": {
    added: "2026-11-20T10:00:00Z",
    description: "Alaska, Chugach mountains",
    license: "CC0",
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
  },
  "File:Old map.png": {
    added: "2026-09-01T10:00:00Z",
    name: "Old map",
    mediatype: "DRAWING",
    description: "A map of the Edo period",
    artist: "Unknown cartographer",
    license: "Public domain",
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
        descriptionurl: `https://commons.wikimedia.org/wiki/${file}`,
        mediatype: p.mediatype ?? "BITMAP",
        extmetadata,
      },
    ],
  };
};

/** Two files an answer, so a test sees the continuation; counts every request. */
export function fakeCommons(): { fetch: Fetch; asked: URL[] } {
  const asked: URL[] = [];
  const fetch: Fetch = async (input) => {
    const url = new URL(input);
    asked.push(url);
    const q = url.searchParams;
    if (url.hostname !== "commons.wikimedia.org" || q.get("generator") !== "categorymembers") {
      return new Response("unknown fake request", { status: 404 });
    }
    const end = q.get("gcmend");
    const all = Object.entries(PICTURES).filter(([, p]) => end === null || p.added >= end);
    const from = Number(q.get("gcmcontinue") ?? 0);
    const run = all.slice(from, from + 2);
    const more = from + 2 < all.length;
    return json({
      batchcomplete: true,
      ...(more ? { continue: { gcmcontinue: String(from + 2), continue: "gcmcontinue||" } } : {}),
      ...(run.length === 0 ? {} : { query: { pages: run.map(([t, p]) => page(t, p)) } }),
    });
  };
  return { fetch, asked };
}
