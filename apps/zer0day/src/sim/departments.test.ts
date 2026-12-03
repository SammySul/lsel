import { describe, expect, test } from "bun:test";
import { apply } from "./commands.ts";
import { ana, run, squat } from "./fixture.ts";
import { actionLock, actionShown, departmentOpen, poolCap, speedOf } from "./rules.ts";
import { tick } from "./tick.ts";

describe("hardware", () => {
  test("is closed until the Workbench is built", () => {
    const state = squat({}, { items: { chips: 4 } });
    expect([departmentOpen(state, "hardware"), apply(state, ana("parts"))]).toEqual([false, []]);
  });

  test("2 chips make 1 parts in 5 s", () => {
    const state = squat({ workbench: 1 }, { items: { chips: 4 } }, "parts");
    run(state, 49);
    expect([state.items, state.xp, state.mastery, state.jobs["ana-petrov"]?.phase]).toEqual([
      { chips: 0, parts: 2 },
      { hardware: 20 },
      { parts: 10 },
      "waiting",
    ]);
  });

  test("the badge cloner is made once, at level 3, and opens Break-ins", () => {
    const state = squat(
      { workbench: 1 },
      { items: { parts: 15, chips: 10 }, xp: { hardware: 125 } },
    );
    expect([actionLock(state, "badge-cloner"), departmentOpen(state, "breakins")]).toEqual([
      { kind: "level", level: 3 },
      false,
    ]);
    state.xp.hardware = 126;
    apply(state, ana("badge-cloner"));
    expect(run(state, 2330)).toEqual([]);
    expect(run(state, 1)).toEqual([
      { kind: "unlocked", unlock: "badge-cloner" },
      { kind: "action-done", crew: "ana-petrov", action: "badge-cloner" },
      { kind: "level-up", department: "hardware", level: 5 },
    ]);
    expect([
      state.unlocks,
      state.jobs,
      state.items,
      departmentOpen(state, "breakins"),
      actionShown(state, "badge-cloner"),
    ]).toEqual([["badge-cloner"], {}, { parts: 0, chips: 0 }, true, false]);
  });
});

describe("breakins", () => {
  test("each bar rolls the office park's loot table: with seed 7, ten bars give these ten things", () => {
    const state = squat({}, { unlocks: ["badge-cloner"] }, "office-park");
    let bars = 0;
    while (bars < 10) bars += tick(state).filter((e) => e.kind === "action-done").length;
    expect([state.items, state.xp, state.ticks]).toEqual([
      { chips: 4, handsets: 1, water: 4, parts: 1 },
      { breakins: 90 },
      243,
    ]);
  });

  test("200 bars follow the weights 45, 25, 20, 10, plus 10 second rolls from mastery", () => {
    const state = squat({}, { unlocks: ["badge-cloner"] }, "office-park");
    let bars = 0;
    while (bars < 200) bars += tick(state).filter((e) => e.kind === "action-done").length;
    expect(state.items).toEqual({ chips: 87, handsets: 23, water: 57, parts: 43 });
  });
});

describe("lifting and recon", () => {
  test("a lift is 1 handset in 4 s, and 2 handsets are cleaned into 1 burner", () => {
    const state = squat({ "faraday-cage": 1 }, {}, "lift-handsets");
    run(state, 40);
    expect([state.items, state.xp]).toEqual([{ handsets: 2 }, { lifting: 14 }]);
    apply(state, ana("burner"));
    run(state, 20);
    expect([state.items, state.xp.cleaning, poolCap("cleaning")]).toEqual([
      { handsets: 0, burner: 1 },
      8,
      212_055,
    ]);
  });

  test("a scan of the home ring is 1 data in 6 s", () => {
    const state = squat({ antenna: 1 }, {}, "scan-block");
    expect([run(state, 29), state.items]).toEqual([[], {}]);
    run(state, 1);
    expect([state.items, state.xp, state.mastery]).toEqual([
      { data: 1 },
      { recon: 10 },
      { "scan-block": 6 },
    ]);
  });
});

describe("dev", () => {
  test("a tool spends data once and its bonus stays: dump-m4p.kml makes Scavenging 5% faster", () => {
    const state = squat({ desk: 1 }, { items: { data: 30 } }, "dump-map");
    expect(run(state, 1165)).toEqual([]);
    expect(run(state, 1)).toEqual([
      { kind: "unlocked", unlock: "dump-map" },
      { kind: "action-done", crew: "ana-petrov", action: "dump-map" },
      { kind: "level-up", department: "dev", level: 2 },
    ]);
    expect([
      state.items,
      state.unlocks,
      Math.round(speedOf(state, "ana-petrov", "ewaste-dump") * 100),
      Math.round(speedOf(state, "ana-petrov", "chips") * 100),
      actionShown(state, "dump-map"),
    ]).toEqual([{ data: 0 }, ["dump-map"], 108, 103, false]);
  });

  test("a tool that builds on another is listed once that one is done", () => {
    const state = squat({ desk: 1 }, { xp: { dev: 279 } });
    expect([actionShown(state, "auto-replant"), actionShown(state, "grow-lights")]).toEqual([
      false,
      true,
    ]);
    state.unlocks.push("grow-lights");
    expect([
      actionShown(state, "auto-replant"),
      actionShown(state, "grow-lights"),
      actionLock(state, "auto-replant"),
    ]).toEqual([true, false, null]);
  });
});
