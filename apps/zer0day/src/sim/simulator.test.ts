import { describe, expect, test } from "bun:test";
import { simulate } from "./simulator.ts";

const minutes = (ms: number | undefined) => (ms === undefined ? null : Math.round(ms / 60_000));

describe("the balance simulator", () => {
  test("plays seed 7 for 12 hours and reaches each milestone at a set minute", () => {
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
    }).toEqual({
      room: 10,
      slot: 40,
      department: 10,
      node: 146,
      board: 73,
      sweep: 79,
      trusted: 450,
      tier2: 450,
      vault: null,
    });
  });
});
