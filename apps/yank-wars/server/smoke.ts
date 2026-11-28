// Signs in as a guest, plays one room round as it and checks the round was kept, then posts one daily run, against a built server: bun server/smoke.ts <out path>
// Proves what only the compiled binary can: the embedded replay worker, puzzles, SQLite and Better Auth's migrations.
import { Database } from "bun:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DayBoard } from "@sammysul/lsel/daily";
import { PROTOCOL, parseKeys, type ServerFrame } from "@yank-wars/engine";

const out = process.argv[2];
if (out === undefined) throw new Error("usage: bun server/smoke.ts <out path>");
const port = 20_000 + Math.floor(Math.random() * 20_000);
// the state directory: the daily board's database and the mismatch log land here
const state = mkdtempSync(join(tmpdir(), "yank-wars-smoke-"));
const proc = Bun.spawn([join(out, "bin/yank-wars")], {
  env: {
    ...process.env,
    YW_PORT: String(port),
    YW_ORIGIN: `http://127.0.0.1:${port}`,
    YW_AUTH_SECRET: crypto.randomUUID() + crypto.randomUUID(),
  },
  cwd: state,
  stdout: "pipe",
  stderr: "inherit",
});

async function listening(): Promise<void> {
  const reader = proc.stdout.getReader();
  let text = "";
  while (!text.includes("listening on")) {
    const { value, done } = await reader.read();
    if (done) throw new Error(`server exited: ${text}`);
    text += new TextDecoder().decode(value);
  }
  reader.releaseLock();
}

type Next = (t: string, ok?: (f: ServerFrame) => boolean) => Promise<ServerFrame>;

// Bun's WebSocket takes request headers; the DOM lib's constructor type doesn't know them.
const BunWebSocket = WebSocket as unknown as new (
  url: string,
  opts: { headers?: Record<string, string> },
) => WebSocket;

function client(cookie?: string): Promise<{ ws: WebSocket; next: Next }> {
  const ws = new BunWebSocket(
    `ws://127.0.0.1:${port}/ws`,
    cookie === undefined ? {} : { headers: { cookie } },
  );
  const frames: ServerFrame[] = [];
  let wake = () => {};
  ws.onmessage = (e) => {
    frames.push(JSON.parse(String(e.data)) as ServerFrame);
    wake();
  };
  const next: Next = async (t, ok = () => true) => {
    for (;;) {
      const i = frames.findIndex((f) => f.t === t && ok(f));
      if (i >= 0) return frames.splice(0, i + 1).at(-1) as ServerFrame;
      await new Promise<void>((r) => {
        wake = r;
      });
    }
  };
  return new Promise((resolve) => {
    ws.onopen = () => resolve({ ws, next });
  });
}

const send = (ws: WebSocket, f: Record<string, unknown>) =>
  ws.send(JSON.stringify({ v: PROTOCOL, ...f }));

// a frame the server refuses gets no answer: fail instead of waiting for CI's own timeout
const giveUp = setTimeout(() => {
  console.error("smoke: no verdict within 60 s");
  proc.kill();
  process.exit(1);
}, 60_000);

try {
  await Promise.race([
    listening(),
    Bun.sleep(10_000).then(() => Promise.reject(new Error("no listening line"))),
  ]);
  const origin = `http://127.0.0.1:${port}`;
  const guest = await fetch(`${origin}/api/auth/sign-in/anonymous`, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: "{}",
  });
  const cookie = guest.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  if (guest.status !== 200 || cookie === "") throw new Error(`guest sign-in ${guest.status}`);
  const as = { origin, cookie, "content-type": "application/json" };
  const named = await fetch(`${origin}/api/me`, {
    method: "PUT",
    headers: as,
    body: JSON.stringify({ name: "smoke" }),
  });
  if (named.status !== 200) throw new Error(`rename ${named.status} ${await named.text()}`);

  const a = await client(cookie);
  send(a.ws, { t: "hello", name: "smoke" });
  const welcome = (await a.next("welcome")) as Extract<ServerFrame, { t: "welcome" }>;
  const b = await client();
  send(b.ws, { t: "hello", room: welcome.state.room, name: "smoke" });
  await b.next("welcome");
  send(a.ws, { t: "lobby", ready: true });
  send(b.ws, { t: "lobby", ready: true });
  const study = (await a.next("state")) as Extract<ServerFrame, { t: "state" }>;
  const id = study.state.puzzleId as string;
  const keys = solutionOf(id);
  send(a.ws, { t: "ready" });
  send(b.ws, { t: "ready" });
  await b.next("state", (f) => f.t === "state" && f.state.phase === "playing");
  send(a.ws, { t: "keys", round: 1, from: 0, entries: keys });
  send(a.ws, { t: "claim", round: 1, length: keys.length, doc: "" });
  const verdict = await a.next("verdict");
  const want = { t: "verdict", round: 1, ok: true, score: keys.length };
  if (JSON.stringify(verdict) !== JSON.stringify(want)) {
    throw new Error(`verdict ${JSON.stringify(verdict)}, expected ${JSON.stringify(want)}`);
  }
  console.log(`smoke: ${id} verified in the built server (${keys.length} keys)`);
  send(b.ws, { t: "forfeit", round: 1 });
  await a.next("state", (f) => f.t === "state" && f.state.phase === "results");
  const kept = new Database(join(state, "accounts.sqlite"), { readonly: true })
    .query("SELECT puzzle, winner, user0 IS NOT NULL AS signedIn, score0, user1 FROM round")
    .all();
  const round = [{ puzzle: id, winner: 0, signedIn: 1, score0: keys.length, user1: null }];
  if (JSON.stringify(kept) !== JSON.stringify(round)) {
    throw new Error(`rounds ${JSON.stringify(kept)}, expected ${JSON.stringify(round)}`);
  }
  console.log("smoke: the round kept with the guest's account");

  const today = (await (await fetch(`${origin}/api/daily`)).json()) as DayBoard;
  const run = solutionOf(today.puzzle);
  const posted = await fetch(`${origin}/api/daily`, {
    method: "POST",
    headers: as,
    body: JSON.stringify({ day: today.day, log: run, ms: 1 }),
  });
  const board = (await posted.json()) as DayBoard;
  const top = board.top[0];
  if (posted.status !== 200 || top?.name !== "smoke" || !top.you || top.score !== run.length) {
    throw new Error(`daily ${posted.status} ${JSON.stringify(board)}`);
  }
  console.log(`smoke: a guest's daily #${today.day} (${today.puzzle}) on the built server's board`);
} finally {
  clearTimeout(giveUp);
  proc.kill();
  rmSync(state, { recursive: true, force: true });
}

function solutionOf(id: string) {
  const json = JSON.parse(
    readFileSync(join(import.meta.dir, `../puzzles/handmade/${id}.json`), "utf8"),
  ) as { solution: string };
  return parseKeys(json.solution);
}
