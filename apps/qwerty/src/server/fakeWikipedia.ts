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

export const REDIRECTS: Record<string, string> = { "Hokusai sketch": "Hokusai" };

// rendered as Wikipedia renders the archive pages: hooks as <li>, the article bold, templates resolved
export const ARCHIVES: Record<string, string> = {
  "Wikipedia:Did_you_know_archive": `<div class="mw-parser-output"><ul><li><a href="#29_November">29 November</a></li></ul>
<ul><li>... that the <b><a href="/wiki/Octopus" title="Octopus">octopus</a></b> <i>(pictured)</i> has three hearts &amp; blue blood?</li>
<li>... that <a href="/wiki/Edo" title="Edo">Edo</a> artist <i><b><a href="/wiki/Hokusai_sketch" title="Hokusai sketch">Hokusai</a></b></i><span class="nowrap">'s</span> wave was printed &#8220;over 5,000 times&#8221;?</li></ul></div>`,
  "Wikipedia:Did_you_know_archive/2026/October": `<ul><li>... that <b><a href="/wiki/No_picture" title="No picture">this article</a></b> has no picture?</li>
<li>... that <b><a href="/wiki/Some_band" title="Some band">some band</a></b> has a non-free logo?</li></ul>`,
  // a lead (section 0): its infobox and pronunciation links aren't the prose's
  Octopus: `<div class="mw-parser-output"><table class="infobox"><tr><td><a href="/wiki/Mollusca" title="Mollusca">Mollusca</a></td></tr></table>
<p>An <b>octopus</b> (<span class="rt-commentedText"><a href="/wiki/Help:IPA/English" title="Help:IPA/English">/ˈɒktəpəs/</a></span>) inspired <a href="/wiki/Hokusai_sketch" class="mw-redirect" title="Hokusai sketch">Hokusai</a> and <a href="/wiki/Some_band" title="Some band">some band</a>.<sup class="reference"><a href="#cite_note-1">[1]</a></sup>
</p><p>See <a href="/wiki/Edo" title="Edo">Edo</a>, <a href="/wiki/No_picture" title="No picture">no picture</a> and <a href="/wiki/Hokusai_sketch" title="Hokusai sketch">Hokusai</a> again.</p></div>`,
};

// the unusual articles' sections, as their wikitext writes them: each entry bold in a table, its quip after
export const UNUSUAL: Record<string, string> = {
  "Wikipedia:Unusual articles/Food": `==Food==
[[File:Biáng.svg|thumb|150px|Think this character is threatening? See [[Octopus|this]].]]
{| class="wikitable"
|-
| width="30%" | '''[[Octopus]]'''
| width="70%" | Three hearts, and the [[Mollusca|mollusc]] has blue blood.
|-
| {{icon|GA}} '''[[Hokusai sketch|Hokusai]]'''
| A wave printed over 5,000 times.
|-
| '''[[No picture]]'''
| Not even one.
|}`,
  "Wikipedia:Unusual articles/Other pages": `{| class="wikitable"
|-
| '''[[Talk:Talk]]'''
| The talk page of talk.
|-
| '''[[:Category:Cats]]'''
| A category.
|-
| '''[[Octopus]]'''
| Listed twice.
|}`,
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
    if (q.get("action") === "parse" && q.get("prop") === "text") {
      const html = ARCHIVES[q.get("page") ?? ""];
      if (html === undefined) {
        return json({
          error: { code: "missingtitle", info: "The page you specified doesn't exist." },
        });
      }
      return json({ parse: { title: q.get("page"), pageid: 2, text: html } });
    }
    if (q.get("action") === "parse" && q.get("prop") === "wikitext") {
      const wikitext = UNUSUAL[q.get("page") ?? ""];
      return wikitext === undefined
        ? json({ error: { code: "missingtitle", info: "The page you specified doesn't exist." } })
        : json({ parse: { title: q.get("page"), pageid: 3, wikitext } });
    }
    if (q.get("action") === "parse") {
      const links = [
        ...Object.keys(ARTICLES).map((title) => ({ ns: 0, title, exists: true })),
        { ns: 4, title: "Wikipedia:Featured article criteria", exists: true },
      ];
      return json({ parse: { title: "Wikipedia:Featured articles", pageid: 1, links } });
    }
    const titles = (q.get("titles") ?? "").split("|");
    if (q.get("prop") === "templates") {
      // the sections it pulls in; a template from another namespace isn't asked for
      const templates = Object.keys(UNUSUAL).map((title) => ({ ns: 4, title }));
      return json({
        batchcomplete: true,
        query: { pages: [{ pageid: 4, ns: 4, title: titles[0], templates }] },
      });
    }
    if (q.get("prop") === "extracts|pageimages") {
      const pages = titles.map((t, i) => {
        const title = (q.get("redirects") && REDIRECTS[t]) || t;
        const a = ARTICLES[title];
        return a === undefined
          ? { ns: 0, title, missing: true }
          : { pageid: i + 1, ns: 0, title, ...a };
      });
      return json({ batchcomplete: true, query: { pages } });
    }
    if (q.get("prop") === "pageimages") {
      const redirects = titles
        .filter((t) => REDIRECTS[t])
        .map((from) => ({ from, to: REDIRECTS[from] }));
      const pages = titles.map((t, i) => {
        const title = REDIRECTS[t] ?? t;
        const a = ARTICLES[title];
        return a === undefined
          ? { ns: 0, title, missing: true }
          : {
              pageid: i + 1,
              ns: 0,
              title,
              ...(a.pageimage === undefined ? {} : { pageimage: a.pageimage }),
            };
      });
      return json({ batchcomplete: true, query: { redirects, pages } });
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
