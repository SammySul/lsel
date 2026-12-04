import { describe, expect, test } from "bun:test";
import { completion, logParts } from "./completion.ts";
import { run, squat } from "./fixture.ts";
import type { NodeId } from "./map.ts";

describe("the completion log", () => {
  test("counts each part out of what the game has, and weighs every part the same", () => {
    const state = squat({}, {}, "ewaste-dump");
    run(state, 20);
    state.cells = [{ node: 2 as NodeId, spec: null, addons: [], stored: 0 }];
    state.vaults = ["pawn-shop"];
    state.beaten = ["lookout", "broker"];
    state.seen = ["toll"];
    expect([
      logParts(state).map(({ name, have, of }) => `${name} ${have}/${of}`),
      Math.round(completion(state) * 10_000) / 10_000,
    ]).toEqual([
      [
        "Items found 1/82",
        "Masteries at 99 0/69",
        "Hostiles beaten 2/42",
        "Nodes held 1/35",
        "Vaults cleared 1/12",
        "Events seen 1/40",
        "Crew 1/14",
      ],
      // (1/82 + 0/69 + 2/42 + 1/35 + 1/12 + 1/40 + 1/14) / 7
      0.0383,
    ]);
  });

  test("an item counts as found the first time any of it arrives, and stays found once used up", () => {
    const state = squat({}, { items: { "e-waste": 2 } }, "chips");
    run(state, 60);
    expect([state.items["e-waste"], state.found]).toEqual([0, ["chips"]]);
  });
});
