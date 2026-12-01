import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fakeWikipedia } from "./fakeWikipedia.ts";
import { Media } from "./media.ts";
import { type Fetch, USER_AGENT, withHeaders } from "./upstream.ts";

const IMAGE =
  "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Octopus2.jpg/1280px-Octopus2.jpg";

function setup() {
  const fake = fakeWikipedia();
  const dir = join(mkdtempSync(join(tmpdir(), "qwerty-media-")), "media");
  const hosts = new Map([
    ["upload.wikimedia.org", fake.fetch],
    ["thumb.wikimedia.org", fake.fetch],
  ]);
  return { ...fake, dir, media: new Media(new Database(":memory:", { strict: true }), dir, hosts) };
}

test("an image is fetched once, then served from disk", async () => {
  const { media, asked } = setup();
  const [a, b] = await Promise.all([media.get(IMAGE, 1), media.get(IMAGE, 1)]);
  const c = await media.get(IMAGE, 2);
  for (const res of [a, b, c]) {
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/jpeg");
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([0xff, 0xd8, 0xff]);
  }
  expect(asked).toEqual([IMAGE]);
});

test("only the sources' image hosts, over https, are proxied", async () => {
  const { media, asked } = setup();
  expect((await media.get("https://example.com/a.jpg", 1)).status).toBe(400);
  expect((await media.get("http://thumb.wikimedia.org/a.jpg", 1)).status).toBe(400);
  expect((await media.get("not a url", 1)).status).toBe(400);
  expect(asked).toEqual([]);
});

test("an upstream that sends no image is a 502 naming the host", async () => {
  const { media } = setup();
  const res = await media.get("https://upload.wikimedia.org/missing.jpg", 1);
  expect(res.status).toBe(502);
  expect(await res.text()).toBe("upload.wikimedia.org did not send the image");
});

test("each host is asked through its own fetch, with the headers it needs", async () => {
  const sent: Record<string, string>[] = [];
  const museum: Fetch = async (_input, init) => {
    sent.push(Object.fromEntries(new Headers(init?.headers)));
    return new Response(new Uint8Array([1]), { headers: { "Content-Type": "image/jpeg" } });
  };
  const hosts = new Map([["www.artic.edu", withHeaders(museum, { "AIC-User-Agent": USER_AGENT })]]);
  const dir = join(mkdtempSync(join(tmpdir(), "qwerty-media-")), "media");
  const media = new Media(new Database(":memory:", { strict: true }), dir, hosts);
  const res = await media.get("https://www.artic.edu/iiif/2/abc/full/843,/0/default.jpg", 1);
  expect(res.status).toBe(200);
  expect(sent).toEqual([
    {
      "user-agent": "qwerty/0.1 (https://qwerty.sammysul.com)",
      "aic-user-agent": "qwerty/0.1 (https://qwerty.sammysul.com)",
    },
  ]);
});

test("over the cap, the least recently viewed images go, from disk too", async () => {
  // four images of 3 bytes under a cap of 10: the fourth takes it to 12, and 2, viewed longest ago, goes
  const fake = fakeWikipedia();
  const dir = join(mkdtempSync(join(tmpdir(), "qwerty-media-")), "media");
  const hosts = new Map([["thumb.wikimedia.org", fake.fetch]]);
  const media = new Media(new Database(":memory:", { strict: true }), dir, hosts, 10);
  const image = (n: number) => `https://thumb.wikimedia.org/${n}.jpg`;
  for (const n of [1, 2, 3]) await media.get(image(n), n);
  await media.get(image(1), 4);
  await media.get(image(4), 5);
  expect(readdirSync(dir).length).toBe(3);
  fake.asked.length = 0;
  for (const n of [1, 3, 4, 2]) await media.get(image(n), 6);
  expect(fake.asked).toEqual([image(2)]);
});

test("an image whose file is gone from disk is fetched again", async () => {
  const { media, asked, dir } = setup();
  await media.get(IMAGE, 1);
  for (const f of readdirSync(dir)) rmSync(join(dir, f));
  const res = await media.get(IMAGE, 2);
  expect(res.status).toBe(200);
  expect(asked).toEqual([IMAGE, IMAGE]);
});
