import { describe, expect, test } from "bun:test";
import { apply } from "./commands.ts";
import { ana, FRESH, game, ines, run, squat } from "./fixture.ts";
import { LEVELS } from "./levels.ts";
import { crewSlots, speedOf } from "./rules.ts";
import { newGame } from "./state.ts";
import { tick } from "./tick.ts";

describe("a new game", () => {
  test("starts with the Server closet, a Freight elevator, a Cleanroom and Ana", () => {
    expect(newGame(7)).toEqual(FRESH);
  });

  test("with nobody assigned, time passes and nothing else changes", () => {
    const state = newGame(7);
    expect([run(state, 30), state]).toEqual([[], { ...FRESH, ticks: 30 }]);
  });
});

describe("scavenging the e-waste dump", () => {
  test("nothing is produced before the 3 s bar fills", () => {
    const state = game({}, ana("ewaste-dump"));
    run(state, 14);
    expect(state).toEqual({
      ...FRESH,
      ticks: 14,
      jobs: { "ana-petrov": { action: "ewaste-dump", progressMs: 2884, phase: "working" } },
    });
  });

  test("a full bar gives 1 e-waste, 5 XP, 3 mastery XP and half of that to the pool; the job repeats", () => {
    const state = game({}, ana("ewaste-dump"));
    run(state, 15);
    expect([state.items, state.xp, state.mastery, state.pool]).toEqual([
      { "e-waste": 1 },
      { scavenging: 5 },
      { "ewaste-dump": 3 },
      { scavenging: 1.5 },
    ]);
    run(state, 35);
    expect(state).toEqual({
      ...FRESH,
      ticks: 50,
      items: { "e-waste": 3 },
      xp: { scavenging: 15 },
      mastery: { "ewaste-dump": 9 },
      pool: { scavenging: 4.5 },
      jobs: { "ana-petrov": { action: "ewaste-dump", progressMs: 1300, phase: "working" } },
      found: ["e-waste"],
    });
  });

  test("an hour is 1,236 bars and level 26; with seed 7, mastery doubles 116 of them", () => {
    const state = squat({ lockers: 5 }, {}, "ewaste-dump");
    run(state, 18_000);
    expect([
      state.xp.scavenging,
      LEVELS.levelOf(state.xp.scavenging ?? 0),
      state.mastery,
      state.items,
    ]).toEqual([6180, 26, { "ewaste-dump": 3708 }, { "e-waste": 1352 }]);
  });
});

describe("cleaning", () => {
  test("a bar takes 2 e-waste as it starts and gives 1 chip; it waits when the e-waste runs out", () => {
    const state = game({ items: { "e-waste": 5 } }, ana("chips"));
    run(state, 1);
    expect([state.items, state.jobs["ana-petrov"]]).toEqual([
      { "e-waste": 3 },
      { action: "chips", progressMs: 206, phase: "working" },
    ]);
    const events = run(state, 38);
    expect(state).toEqual({
      ...FRESH,
      ticks: 39,
      items: { "e-waste": 1, chips: 2 },
      xp: { cleaning: 16 },
      mastery: { chips: 8 },
      pool: { cleaning: 4 },
      jobs: { "ana-petrov": { action: "chips", progressMs: 0, phase: "waiting" } },
      // the e-waste was put in the lockers by hand, not found
      found: ["chips"],
    });
    expect(events.at(-1)).toEqual({
      kind: "job-waiting",
      crew: "ana-petrov",
      action: "chips",
    });
  });

  test("a waiting job starts again by itself when its inputs return", () => {
    const state = game({}, ana("chips"));
    expect([run(state, 1), run(state, 5)]).toEqual([
      [{ kind: "job-waiting", crew: "ana-petrov", action: "chips" }],
      [],
    ]);
    state.items["e-waste"] = 2;
    run(state, 1);
    expect([state.items, state.jobs["ana-petrov"]]).toEqual([
      { "e-waste": 0 },
      { action: "chips", progressMs: 206, phase: "working" },
    ]);
  });

  test("taking someone off a started bar gives its inputs back", () => {
    const state = game({ items: { "e-waste": 5 } }, ana("chips"));
    run(state, 5);
    apply(state, { kind: "unassign", crew: "ana-petrov" });
    expect([state.items, state.jobs]).toEqual([{ "e-waste": 5 }, {}]);
  });
});

describe("crew", () => {
  test("only someone on the roster can be assigned, and only while a slot is free", () => {
    const state = game();
    expect(apply(state, ines("ewaste-dump"))).toEqual([]);
    state.crew.push("ines-duarte");
    apply(state, ana("ewaste-dump"));
    expect([crewSlots(state), apply(state, ines("rain-barrels"))]).toEqual([1, []]);
    state.rooms.bunks = 1;
    expect([crewSlots(state), apply(state, ines("rain-barrels"))]).toEqual([
      2,
      [{ kind: "job-started", crew: "ines-duarte", action: "rain-barrels" }],
    ]);
  });

  test("two crew work side by side, and Ines mines 10% faster", () => {
    const state = game(
      { crew: ["ana-petrov", "ines-duarte"], rooms: { ...FRESH.rooms, bunks: 1 } },
      ana("ewaste-dump"),
      ines("rain-barrels"),
    );
    run(state, 14);
    expect([state.items, state.jobs]).toEqual([
      { runoff: 1 },
      {
        "ana-petrov": { action: "ewaste-dump", progressMs: 2884, phase: "working" },
        "ines-duarte": { action: "rain-barrels", progressMs: 80, phase: "working" },
      },
    ]);
  });

  test("a room project takes one crew member", () => {
    const state = game(
      {
        crew: ["ana-petrov", "ines-duarte"],
        rooms: { ...FRESH.rooms, bunks: 1 },
        xp: { buildout: 279 },
      },
      ana("generator-1"),
    );
    expect(apply(state, ines("generator-1"))).toEqual([]);
  });

  test("speed adds up: Ana's 3%, 2% per Generator level, 3% from a pool at 10%", () => {
    const state = game();
    const speeds = [speedOf(state, "ana-petrov", "ewaste-dump")];
    state.rooms.generator = 1;
    speeds.push(speedOf(state, "ana-petrov", "ewaste-dump"));
    state.pool.scavenging = 14_137;
    speeds.push(speedOf(state, "ana-petrov", "ewaste-dump"), speedOf(state, "ana-petrov", "water"));
    expect(speeds.map((s) => Math.round(s * 100))).toEqual([103, 105, 108, 105]);
  });
});

describe("commands", () => {
  test("report the job they started or stopped, and nothing when they changed nothing", () => {
    const state = game();
    const unassign = { kind: "unassign", crew: "ana-petrov" } as const;
    expect([
      apply(state, unassign),
      apply(state, ana("ewaste-dump")),
      apply(state, ana("ewaste-dump")),
      apply(state, unassign),
    ]).toEqual([
      [],
      [{ kind: "job-started", crew: "ana-petrov", action: "ewaste-dump" }],
      [],
      [{ kind: "job-stopped", crew: "ana-petrov" }],
    ]);
  });

  test("moving someone to another job drops the bar they were on", () => {
    const state = game({ items: { "e-waste": 2 } }, ana("chips"));
    run(state, 3);
    apply(state, ana("ewaste-dump"));
    expect([state.items, state.jobs]).toEqual([
      { "e-waste": 2 },
      { "ana-petrov": { action: "ewaste-dump", progressMs: 0, phase: "new" } },
    ]);
  });

  test("unassigning stops the job and keeps what was made", () => {
    const state = game({}, ana("ewaste-dump"));
    run(state, 20);
    apply(state, { kind: "unassign", crew: "ana-petrov" });
    run(state, 30);
    expect([state.items, state.xp, state.jobs, state.ticks]).toEqual([
      { "e-waste": 1 },
      { scavenging: 5 },
      {},
      50,
    ]);
  });
});

describe("events", () => {
  test("a tick reports the bar that finished in it, and nothing otherwise", () => {
    const state = game({}, ana("ewaste-dump"));
    run(state, 14);
    expect([tick(state), tick(state)]).toEqual([
      [{ kind: "action-done", crew: "ana-petrov", action: "ewaste-dump" }],
      [],
    ]);
  });

  test("the bar that brings scavenging to 60 XP also reports level 2", () => {
    const state = game({}, ana("ewaste-dump"));
    run(state, 174);
    expect(tick(state)).toEqual([
      { kind: "action-done", crew: "ana-petrov", action: "ewaste-dump" },
      { kind: "level-up", department: "scavenging", level: 2 },
    ]);
  });
});
