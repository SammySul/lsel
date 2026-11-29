import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fakeWikipedia } from "./fakeWikipedia.ts";
import { Media } from "./media.ts";

const IMAGE =
  "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Octopus2.jpg/1280px-Octopus2.jpg";

function setup() {
  const fake = fakeWikipedia();
  const dir = join(mkdtempSync(join(tmpdir(), "qwerty-media-")), "media");
  return { ...fake, media: new Media(new Database(":memory:", { strict: true }), dir, fake.fetch) };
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
