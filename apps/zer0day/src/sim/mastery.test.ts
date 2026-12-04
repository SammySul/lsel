import { describe, expect, test } from "bun:test";
import { apply } from "./commands.ts";
import type { GameEvent } from "./events.ts";
import { ana, game, run, squat } from "./fixture.ts";
import { LEVELS } from "./levels.ts";
import { MASTERY, masteryChance } from "./mastery.ts";
import { bonusChance, masteryLevel, poolCap, poolShare } from "./rules.ts";
import { tick } from "./tick.ts";

describe("mastery", () => {
  test("75 mastery XP is level 10, which the 25th bar reports", () => {
    const state = game({}, ana("ewaste-dump"));
    const steps = (events: GameEvent[]) => events.filter((e) => e.kind === "mastery-step");
    expect([steps(run(state, 364)), masteryLevel(state, "ewaste-dump")]).toEqual([[], 9]);
    expect([steps(run(state, 1)), state.mastery, masteryLevel(state, "ewaste-dump")]).toEqual([
      [{ kind: "mastery-step", action: "ewaste-dump", level: 10 }],
      { "ewaste-dump": 75 },
      10,
    ]);
  });

  test("the chance grows at 10, 25, 50, 75 and 99, to 30%", () => {
    expect([9, 10, 24, 25, 50, 75, 98, 99].map(masteryChance)).toEqual([
      0, 0.05, 0.05, 0.1, 0.15, 0.2, 0.2, 0.3,
    ]);
    expect([MASTERY.total, MASTERY.levelOf(141_369), MASTERY.levelOf(141_370)]).toEqual([
      141_370, 98, 99,
    ]);
  });

  test("at mastery 99 a scavenging bar is doubled about 3 times in 10: 271 of 1,000 with seed 7", () => {
    const state = squat({ lockers: 5 }, { mastery: { "ewaste-dump": 141_370 } }, "ewaste-dump");
    let bars = 0;
    while (bars < 1000) bars += tick(state).filter((e) => e.kind === "action-done").length;
    expect([state.items, state.xp]).toEqual([{ "e-waste": 1271 }, { scavenging: 5000 }]);
  });

  test("at mastery 99 cleaning keeps its e-waste about 3 times in 10: 2,000 e-waste make 1,404 chips with seed 7", () => {
    const state = squat(
      { lockers: 5 },
      { mastery: { chips: 141_370 }, items: { "e-waste": 2000 } },
      "chips",
    );
    while (state.jobs["ana-petrov"]?.phase !== "waiting") tick(state);
    expect(state.items).toEqual({ "e-waste": 0, chips: 1404 });
  });

  test("buildout has nothing to master", () => {
    const state = game({ items: { chips: 20, water: 10 } }, ana("bunks-1"));
    run(state, 2913);
    expect([state.mastery, state.pool, bonusChance(state, "bunks-1")]).toEqual([{}, {}, 0]);
  });
});

describe("the mastery pool", () => {
  test("is full at half of its items' mastery to 99, and gives its bonuses as it fills", () => {
    const state = game();
    expect([poolCap("scavenging"), poolCap("buildout")]).toEqual([565_480, 0]);
    state.pool.scavenging = 141_369;
    expect([poolShare(state, "scavenging"), bonusChance(state, "ewaste-dump")]).toEqual([
      141_369 / 565_480,
      0,
    ]);
    state.pool.scavenging = 141_370;
    expect(bonusChance(state, "ewaste-dump")).toBe(0.05);
  });

  test("never holds more than its cap", () => {
    const state = game({ pool: { scavenging: 565_479 } }, ana("ewaste-dump"));
    run(state, 15);
    expect(state.pool).toEqual({ scavenging: 565_480 });
  });

  test("spending it raises an item by one mastery level, for the XP that level still needs", () => {
    const state = game({ pool: { scavenging: 100 }, mastery: { "ewaste-dump": 4 } });
    const spend = { kind: "spend-pool", action: "ewaste-dump" } as const;
    expect([apply(state, spend), state.pool, state.mastery]).toEqual([
      [],
      { scavenging: 98 },
      { "ewaste-dump": 6 },
    ]);
    state.mastery["ewaste-dump"] = 70;
    expect([apply(state, spend), state.pool, masteryLevel(state, "ewaste-dump")]).toEqual([
      [{ kind: "mastery-step", action: "ewaste-dump", level: 10 }],
      { scavenging: 93 },
      10,
    ]);
  });

  test("cannot be spent beyond what it holds, or on a room", () => {
    const state = game({ pool: { scavenging: 5, buildout: 500 } });
    expect([
      apply(state, { kind: "spend-pool", action: "ewaste-dump" }),
      apply(state, { kind: "spend-pool", action: "bunks-1" }),
      state.pool,
    ]).toEqual([[], [], { scavenging: 5, buildout: 500 }]);
  });
});

describe("levels", () => {
  test("the next level costs round(60 × 1.1^(level − 1))", () => {
    expect([1, 2, 3, 4, 15, 98].map(LEVELS.forNext)).toEqual([60, 66, 73, 80, 228, 621_215]);
  });

  test("a level starts at the summed cost of the ones before it", () => {
    expect([0, 59, 60, 125, 126, 279, 1678, 1679].map(LEVELS.levelOf)).toEqual([
      1, 1, 2, 2, 3, 5, 14, 15,
    ]);
  });

  test("level 99 takes 6,832,764 XP and is the cap", () => {
    expect([
      LEVELS.levelOf(6_832_763),
      LEVELS.levelOf(6_832_764),
      LEVELS.levelOf(50_000_000),
      LEVELS.toReachNext(98),
      LEVELS.toReachNext(99),
    ]).toEqual([98, 99, 99, 6_832_764, null]);
  });
});
