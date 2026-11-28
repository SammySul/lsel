// Finished room rounds, one row each, beside the accounts in the same database.

import type { Database } from "bun:sqlite";
import type { Seat } from "@yank-wars/engine";

/** One seat of a finished round: the signed-in account (null for a player without one), its name, and its verified keys and time if it locked in. */
export interface RoundSeat {
  readonly account: string | null;
  readonly name: string;
  readonly score: number | null;
  readonly ms: number | null;
}

export interface FinishedRound {
  readonly room: string;
  readonly round: number;
  readonly puzzle: string;
  /** when it finished, ms since the epoch */
  readonly at: number;
  /** null: a draw, or nobody locked in */
  readonly winner: Seat | null;
  readonly seats: readonly [RoundSeat, RoundSeat];
}

export class Rounds {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
    db.run(`CREATE TABLE IF NOT EXISTS round (
      room TEXT NOT NULL, round INTEGER NOT NULL, puzzle TEXT NOT NULL, at INTEGER NOT NULL,
      winner INTEGER,
      user0 TEXT, name0 TEXT NOT NULL, score0 INTEGER, ms0 INTEGER,
      user1 TEXT, name1 TEXT NOT NULL, score1 INTEGER, ms1 INTEGER,
      PRIMARY KEY (room, round))`);
  }

  record(r: FinishedRound): void {
    const [a, b] = r.seats;
    this.#db
      .query("INSERT OR IGNORE INTO round VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(
        r.room,
        r.round,
        r.puzzle,
        r.at,
        r.winner,
        a.account,
        a.name,
        a.score,
        a.ms,
        b.account,
        b.name,
        b.score,
        b.ms,
      );
  }

  /** A guest's rounds go to the account it signed in to. */
  move(from: string, to: string): void {
    this.#db.transaction(() => {
      for (const user of ["user0", "user1"]) {
        this.#db.query(`UPDATE round SET ${user} = ? WHERE ${user} = ?`).run(to, from);
      }
    })();
  }
}
