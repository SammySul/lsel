// A stand-in for Forgejo's release list in its real shape (checked Dec 1, 2026), for tests only.

import { RELEASES } from "./releases.ts";

const release = (tag_name: string, published_at: string) => ({
  id: tag_name.length,
  tag_name,
  target_commitish: "main",
  name: tag_name,
  draft: false,
  prerelease: false,
  published_at,
});

/** Newest first, as Forgejo lists them; older releases of the same app further down. */
export const RELEASE_LIST = [
  release("qwerty-v0.1.0", "2026-12-01T11:17:24+01:00"),
  release("grab-v0.7.6", "2026-11-29T23:19:03+01:00"),
  release("typ-v1.3.4", "2026-11-28T23:19:03+01:00"),
  release("grab-v0.7.5", "2026-11-28T10:00:00+01:00"),
  release("yank-wars-v1.7.7", "2026-11-27T23:19:03+01:00"),
  release("sammysul-v0.2.5", "2026-11-27T20:00:00+01:00"),
  release("lsel-station-v0.7.5", "2026-11-26T23:19:03+01:00"),
  release("dajaj-v1.4.5", "2026-11-25T23:19:03+01:00"),
];

/** Pages of `limit`, as Forgejo pages them; counts every request. */
export function fakeForgejo(list = RELEASE_LIST) {
  const asked: string[] = [];
  const fetch = async (input: string) => {
    asked.push(input);
    const url = new URL(input);
    if (`${url.origin}${url.pathname}` !== RELEASES)
      return new Response("not found", { status: 404 });
    const limit = Number(url.searchParams.get("limit") ?? 30);
    const page = Number(url.searchParams.get("page") ?? 1);
    return Response.json(list.slice((page - 1) * limit, page * limit), {
      headers: { "X-Total-Count": `${list.length}` },
    });
  };
  return { fetch, asked };
}
