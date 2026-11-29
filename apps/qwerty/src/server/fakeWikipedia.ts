// A stand-in for Wikipedia's API and image hosts in their real shapes (checked Nov 29, 2026), for tests only.

import type { Fetch } from "./upstream.ts";

interface FakeArticle {
  extract?: string;
  pageimage?: string;
}
interface FakeFile {
  repository: "shared" | "local";
  artist?: string;
  license: string;
}

export const ARTICLES: Record<string, FakeArticle> = {
  Octopus: {
    extract:
      "An octopus is a soft-bodied, eight-limbed mollusc of the order Octopoda.\nIt has three hearts.",
    pageimage: "Octopus2.jpg",
  },
  Hokusai: {
    extract: "Katsushika Hokusai was a Japanese ukiyo-e artist of the Edo period.",
    pageimage: "Hokusai_as_an_old_man.jpg",
  },
  "Some band": { extract: "Some band is a band.", pageimage: "Some_band_logo.png" },
  "A treaty": { extract: "A treaty was signed.", pageimage: "Treaty_scan.jpg" },
  "No picture": { extract: "This article has no image." },
};

export const FILES: Record<string, FakeFile> = {
  "Octopus2.jpg": {
    repository: "shared",
    artist: '<a href="//commons.wikimedia.org/wiki/User:Albert_kok">Albert   Kok</a>',
    license: "CC BY-SA 3.0",
  },
  "Hokusai as an old man.jpg": { repository: "shared", license: "Public domain" },
  "Some band logo.png": { repository: "local", license: "Fair use" },
  "Treaty scan.jpg": { repository: "shared", artist: "Someone", license: "GFDL" },
};

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });

const thumb = (file: string) => {
  const name = file.replaceAll(" ", "_");
  return `https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/${name}/1280px-${name}?utm_source=en.wikipedia.org&utm_campaign=imageinfo`;
};

/** Counts every request, so a test can see what was asked twice. */
export function fakeWikipedia(): { fetch: Fetch; asked: string[] } {
  const asked: string[] = [];
  const fetch: Fetch = async (input) => {
    const url = new URL(input);
    asked.push(url.href);
    if (url.hostname === "thumb.wikimedia.org") {
      return new Response(new Uint8Array([0xff, 0xd8, 0xff]), {
        headers: { "Content-Type": "image/jpeg" },
      });
    }
    const q = url.searchParams;
    if (q.get("action") === "parse") {
      const links = [
        ...Object.keys(ARTICLES).map((title) => ({ ns: 0, title, exists: true })),
        { ns: 4, title: "Wikipedia:Featured article criteria", exists: true },
      ];
      return json({ parse: { title: "Wikipedia:Featured articles", pageid: 1, links } });
    }
    const titles = (q.get("titles") ?? "").split("|");
    if (q.get("prop") === "extracts|pageimages") {
      const pages = titles.map((title, i) => ({ pageid: i + 1, ns: 0, title, ...ARTICLES[title] }));
      return json({ batchcomplete: true, query: { pages } });
    }
    if (q.get("prop") === "imageinfo") {
      const pages = titles.map((t) => {
        const name = t.replace(/^File:/, "").replaceAll("_", " ");
        const f = FILES[name];
        if (f === undefined) return { ns: 6, title: `File:${name}`, missing: true };
        const extmetadata = {
          ...(f.artist === undefined
            ? {}
            : { Artist: { value: f.artist, source: "commons-desc-page" } }),
          LicenseShortName: { value: f.license, source: "commons-desc-page", hidden: "" },
        };
        return {
          ns: 6,
          title: `File:${name}`,
          missing: true,
          known: true,
          imagerepository: f.repository,
          imageinfo: [{ thumburl: thumb(name), thumbwidth: 1280, thumbheight: 974, extmetadata }],
        };
      });
      return json({ batchcomplete: true, query: { pages } });
    }
    return new Response("unknown fake request", { status: 404 });
  };
  return { fetch, asked };
}
