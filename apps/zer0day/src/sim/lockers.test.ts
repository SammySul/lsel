import { describe, expect, test } from "bun:test";
import { apply } from "./commands.ts";
import { ana, game, run, squat } from "./fixture.ts";
import { HOME, type NodeId } from "./map.ts";
import { lockerSize } from "./rules.ts";
import { summarize } from "./summary.ts";

const BLOCK_2 = 2 as NodeId;

describe("the lockers", () => {
  test("hold 500 of each item; Lockers I to V raise it to 1,000, 2,500, 5,000, 10,000 and 25,000", () => {
    expect([0, 1, 2, 3, 4, 5].map((lockers) => lockerSize(squat({ lockers })))).toEqual([
      500, 1000, 2500, 5000, 10_000, 25_000,
    ]);
  });

  test("scavenging stops at 500 e-waste and waits, then goes on by itself once some is used", () => {
    const state = game({ items: { "e-waste": 499 } }, ana("ewaste-dump"));
    expect(run(state, 30)).toEqual([
      { kind: "action-done", crew: "ana-petrov", action: "ewaste-dump" },
      { kind: "job-waiting", crew: "ana-petrov", action: "ewaste-dump" },
    ]);
    expect([state.items, state.jobs]).toEqual([
      { "e-waste": 500 },
      { "ana-petrov": { action: "ewaste-dump", progressMs: 0, phase: "waiting" } },
    ]);
    state.items["e-waste"] = 499;
    run(state, 16);
    expect(state.items).toEqual({ "e-waste": 500 });
  });

  test("a Lockers I built while a job waits lets it go on to 1,000", () => {
    const state = game({ items: { "e-waste": 500 } }, ana("ewaste-dump"));
    run(state, 30);
    state.rooms.lockers = 1;
    run(state, 15);
    expect(state.items).toEqual({ "e-waste": 501 });
  });

  test("a cleaning job waits without taking its inputs while its output is full", () => {
    const state = game({ items: { "e-waste": 10, chips: 500 } }, ana("chips"));
    run(state, 100);
    expect([state.items, state.jobs["ana-petrov"]?.phase]).toEqual([
      { "e-waste": 10, chips: 500 },
      "waiting",
    ]);
  });

  test("breakins waits while any of its hauls is full", () => {
    const state = squat({}, { unlocks: ["badge-cloner"], items: { water: 500 } }, "office-park");
    run(state, 500);
    expect([state.items, state.jobs["ana-petrov"]?.phase]).toEqual([{ water: 500 }, "waiting"]);
  });

  test("more than the lockers from before there was one is kept, and nothing is added to it", () => {
    const state = game({ items: { "e-waste": 20_000 } }, ana("ewaste-dump"));
    run(state, 100);
    expect(state.items).toEqual({ "e-waste": 20_000 });
  });

  test("coin has no limit", () => {
    const state = squat(
      { "dead-drop": 1 },
      { revealed: [HOME, 7 as NodeId], items: { coin: 1_000_000, chips: 10 } },
      "sell-chips",
    );
    run(state, 150);
    expect(state.items).toEqual({ coin: 1_000_040, chips: 0 });
  });

  test("a grown bed waits for space, then is harvested", () => {
    const state = squat(
      { growroom: 1 },
      { beds: [{ crop: "greens", progressMs: 0 }, null], items: { greens: 497 } },
    );
    expect(run(state, 1600)).toEqual([]);
    expect(state.beds).toEqual([{ crop: "greens", progressMs: 300_000 }, null]);
    state.items.greens = 496;
    expect(run(state, 1)).toEqual([{ kind: "harvested", bed: 0, crop: "greens" }]);
    expect(state.items).toEqual({ greens: 500 });
  });

  test("a cell pauses while one of its yields is full", () => {
    const state = squat(
      {},
      {
        revealed: [HOME, BLOCK_2],
        cells: [{ node: BLOCK_2, spec: "scrappers", addons: [], stored: 0 }],
        items: { runoff: 500 },
      },
    );
    run(state, 300);
    expect([state.items, state.cells[0]?.stored]).toEqual([{ runoff: 500 }, 0]);
  });

  test("the away summary lists what is full", () => {
    const before = game({}, ana("ewaste-dump"));
    before.items["e-waste"] = 499;
    const after = structuredClone(before);
    apply(after, { kind: "unassign", crew: "ana-petrov" });
    apply(after, ana("ewaste-dump"));
    run(after, 30);
    expect(summarize(before, after, 6000).full).toEqual(["e-waste"]);
  });
});
