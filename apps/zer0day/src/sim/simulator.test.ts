import { describe, expect, test } from "bun:test";
import { simulate } from "./simulator.ts";

// the simulator plays a day in seconds, and the Nix sandbox runs it slower
const SLOW = 60_000;
const minutes = (ms: number | undefined) => (ms === undefined ? null : Math.round(ms / 60_000));

describe("the balance simulator", () => {
  test(
    "plays seed 7 for 12 hours and reaches each milestone at a set minute",
    () => {
      const { ms } = simulate(7, 12 * 60 * 60 * 1000);
      expect({
        room: minutes(ms["first room"]),
        slot: minutes(ms["second crew slot"]),
        department: minutes(ms["second department"]),
        node: minutes(ms["first node claimed"]),
        board: minutes(ms["first board"]),
        sweep: minutes(ms["first sweep"]),
        trusted: minutes(ms["first faction Trusted"]),
        tier2: minutes(ms["tier 2 open"]),
        vault: minutes(ms["first vault"]),
        tier3: minutes(ms["tier 3 open"]),
        tier4: minutes(ms["tier 4 open"]),
      }).toEqual({
        room: 10,
        slot: 40,
        department: 10,
        node: 146,
        board: 73,
        sweep: 79,
        trusted: 433,
        tier2: 433,
        vault: 440,
        tier3: 567,
        tier4: null,
      });
    },
    SLOW,
  );

  test(
    "on seed 7 the Bureau trusts the policy as the second day's offers come, which opens tier 4; the second botnet is days off",
    () => {
      const { ms } = simulate(7, 25 * 60 * 60 * 1000);
      expect([
        minutes(ms["tier 3 open"]),
        minutes(ms["tier 4 open"]),
        minutes(ms["second botnet"]),
      ]).toEqual([567, 1440, null]);
    },
    SLOW,
  );
});
