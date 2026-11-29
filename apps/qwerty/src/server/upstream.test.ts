import { expect, test } from "bun:test";
import { chunks, polite } from "./upstream.ts";

function upstream(statuses: { status: number; retryAfter?: string }[]) {
  const log: string[] = [];
  const fetch = async (input: string | URL) => {
    log.push(`ask ${input}`);
    const next = statuses.shift() ?? { status: 200 };
    const headers: Record<string, string> =
      next.retryAfter === undefined ? {} : { "Retry-After": next.retryAfter };
    return new Response(null, { status: next.status, headers });
  };
  const sleep = async (ms: number) => {
    log.push(`wait ${ms}`);
  };
  return { fetch, sleep, log };
}

test("requests go one at a time, a gap apart", async () => {
  const { fetch, sleep, log } = upstream([]);
  const ask = polite(fetch, 350, sleep);
  await Promise.all([ask("https://a.test/1"), ask("https://a.test/2")]);
  expect(log).toEqual(["ask https://a.test/1", "wait 350", "ask https://a.test/2", "wait 350"]);
});

test("a 429 waits as Retry-After says, a 503 without it 5 s doubling, then gives up", async () => {
  const { fetch, sleep, log } = upstream([
    { status: 429, retryAfter: "7" },
    { status: 503 },
    { status: 503 },
    { status: 503 },
  ]);
  const res = await polite(fetch, 350, sleep)("https://a.test/1");
  expect(res.status).toBe(503);
  expect(log).toEqual([
    "ask https://a.test/1",
    "wait 7000",
    "ask https://a.test/1",
    "wait 10000",
    "ask https://a.test/1",
    "wait 20000",
    "ask https://a.test/1",
  ]);
});

test("chunks splits into runs, the last one shorter", () => {
  expect(chunks([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  expect(chunks([], 2)).toEqual([]);
});
