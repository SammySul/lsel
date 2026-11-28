import { Database } from "bun:sqlite";
import { expect, test } from "bun:test";
import { type FinishedRound, Rounds } from "./rounds.ts";

const round = (room: string, user0: string | null): FinishedRound => ({
  room,
  round: 1,
  puzzle: "probe",
  at: 1_000,
  winner: 1,
  seats: [
    { account: user0, name: "ada", score: null, ms: null },
    { account: "gh-bob", name: "bob", score: 4, ms: 2_500 },
  ],
});

test("a finished round is kept once, and a guest's rounds follow it to its account", () => {
  const db = new Database(":memory:", { strict: true });
  const rounds = new Rounds(db);
  rounds.record(round("r1", "guest-ada"));
  rounds.record(round("r1", "someone else"));
  rounds.record(round("r2", null));
  rounds.move("guest-ada", "gh-ada");
  expect(db.query("SELECT * FROM round ORDER BY room").all()).toEqual([
    {
      room: "r1",
      round: 1,
      puzzle: "probe",
      at: 1000,
      winner: 1,
      user0: "gh-ada",
      name0: "ada",
      score0: null,
      ms0: null,
      user1: "gh-bob",
      name1: "bob",
      score1: 4,
      ms1: 2500,
    },
    {
      room: "r2",
      round: 1,
      puzzle: "probe",
      at: 1000,
      winner: 1,
      user0: null,
      name0: "ada",
      score0: null,
      ms0: null,
      user1: "gh-bob",
      name1: "bob",
      score1: 4,
      ms1: 2500,
    },
  ]);
});
