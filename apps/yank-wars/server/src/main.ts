// Starts the server: the built web app, the rooms on /ws, and /api (accounts and the daily board).

import { Database } from "bun:sqlite";
import { serve } from "@sammysul/lsel/server";
import { type Api, api } from "./api.ts";
import { CSP, ENV, github, PORT } from "./config.ts";
import { openBoard } from "./daily.ts";
import { mismatchLog } from "./mismatches.ts";
import { PUZZLES, picker } from "./puzzles.ts";
import { Replayer } from "./replay.ts";
import { Rooms } from "./rooms.ts";

const replayer = new Replayer();
const verify = replayer.verify.bind(replayer);
// Better Auth brings its tables up to date before the first request is answered; set by routes, which serve() calls first
let ready: Promise<Api>;
const rooms = new Rooms({
  puzzles: PUZZLES,
  pick: picker(PUZZLES),
  verify,
  // The working directory is the service's state directory on twelve.
  mismatch: mismatchLog("mismatches.jsonl"),
  finished: (r) => {
    ready.then((a) => a.rounds.record(r)).catch((e: unknown) => console.error("rounds:", e));
  },
});

serve({
  name: "yank-wars",
  prefix: "YW",
  port: PORT,
  csp: CSP,
  extra: ENV,
  routes: (config) => {
    ready = api({
      // in the service's state directory, like the mismatch log
      accounts: new Database("accounts.sqlite", { create: true, strict: true }),
      board: openBoard("daily.sqlite"),
      origin: config.YW_ORIGIN,
      secret: config.YW_AUTH_SECRET,
      github: github(config),
      puzzles: PUZZLES,
      verify,
    });
    ready.catch((e: unknown) => {
      console.error("accounts:", e);
      process.exit(1);
    });
    return async (req, url) =>
      url.pathname.startsWith("/api/") ? (await ready).routes(req, url) : undefined;
  },
  socket: () => rooms.socket(async (req) => (await ready).account(req)),
});
