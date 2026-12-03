import { describe, expect, test } from "bun:test";
import { apply } from "./commands.ts";
import { ana, FRESH, game, run } from "./fixture.ts";
import { actionLock, actionShown, crewSlots } from "./rules.ts";

describe("buildout", () => {
  const stocked = { items: { chips: 20, water: 10 } } as const;

  test("Bunks I takes 20 chips and 10 water and 10 minutes, then Ines joins and there are 2 slots", () => {
    const state = game({ items: { ...stocked.items } }, ana("bunks-1"));
    expect([run(state, 2912), state.rooms.bunks, crewSlots(state)]).toEqual([[], undefined, 1]);
    expect(run(state, 1)).toEqual([
      { kind: "room-built", room: "bunks", level: 1 },
      { kind: "crew-joined", crew: "ines-duarte" },
      { kind: "action-done", crew: "ana-petrov", action: "bunks-1" },
      { kind: "level-up", department: "buildout", level: 5 },
    ]);
    expect([state, crewSlots(state)]).toEqual([
      {
        ...FRESH,
        ticks: 2913,
        items: { chips: 0, water: 0 },
        xp: { buildout: 300 },
        rooms: { closet: 1, "freight-elevator": 1, cleanroom: 1, bunks: 1 },
        crew: ["ana-petrov", "ines-duarte"],
      },
      2,
    ]);
  });

  test("a project keeps its progress while nobody is on it, and is paid for once", () => {
    const state = game({ items: { ...stocked.items } }, ana("bunks-1"));
    run(state, 100);
    apply(state, { kind: "unassign", crew: "ana-petrov" });
    expect([state.items, state.jobs, state.projects]).toEqual([
      { chips: 0, water: 0 },
      {},
      { "bunks-1": 20_600 },
    ]);
    apply(state, ana("bunks-1"));
    run(state, 1);
    expect([state.items, state.jobs, state.projects]).toEqual([
      { chips: 0, water: 0 },
      { "ana-petrov": { action: "bunks-1", progressMs: 20_806, phase: "working" } },
      {},
    ]);
  });

  test("Generator I opens at Build-out level 5", () => {
    const state = game();
    expect([actionLock(state, "generator-1"), apply(state, ana("generator-1"))]).toEqual([
      { kind: "level", level: 5 },
      [],
    ]);
    state.xp.buildout = 279;
    expect([actionLock(state, "generator-1"), apply(state, ana("generator-1"))]).toEqual([
      null,
      [{ kind: "job-started", crew: "ana-petrov", action: "generator-1" }],
    ]);
  });

  test("a room's next level is listed once the one before is built, and needs the Server closet at that level", () => {
    const state = game();
    expect([actionShown(state, "bunks-1"), actionShown(state, "bunks-2")]).toEqual([true, false]);
    state.rooms.bunks = 1;
    state.xp.buildout = 1679;
    expect([
      actionShown(state, "bunks-1"),
      actionShown(state, "bunks-2"),
      actionLock(state, "bunks-2"),
      actionLock(state, "closet-2"),
    ]).toEqual([false, true, { kind: "closet", level: 2 }, null]);
  });
});
