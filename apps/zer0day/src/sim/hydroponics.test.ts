import { describe, expect, test } from "bun:test";
import { apply } from "./commands.ts";
import { run, squat } from "./fixture.ts";
import { bedCount, growthSpeed } from "./rules.ts";

describe("hydroponics", () => {
  test("a Grow room comes with two empty beds", () => {
    const state = squat(
      {},
      {
        items: { parts: 10, chips: 20, water: 20 },
        xp: { buildout: 367 },
      },
      "growroom-1",
    );
    run(state, 4369);
    expect([state.rooms.growroom, bedCount(state), state.beds]).toEqual([1, 2, [null, null]]);
  });

  test("planting takes 2 water, and only an empty bed that exists can be planted", () => {
    const state = squat({ growroom: 1 }, { beds: [null, null], items: { water: 3 } });
    const plant = (bed: number) => apply(state, { kind: "plant", bed, crop: "greens" });
    expect([plant(0), plant(0), plant(2), plant(1), state.items, state.beds]).toEqual([
      [{ kind: "planted", bed: 0, crop: "greens" }],
      [],
      [],
      [],
      { water: 1 },
      [{ crop: "greens", progressMs: 0 }, null],
    ]);
  });

  test("greens grows in 5 minutes with nobody assigned, then the bed is empty again", () => {
    const state = squat({ growroom: 1 }, { beds: [{ crop: "greens", progressMs: 0 }, null] });
    expect(run(state, 1499)).toEqual([]);
    expect(run(state, 1)).toEqual([{ kind: "harvested", bed: 0, crop: "greens" }]);
    expect([state.items, state.xp, state.beds]).toEqual([
      { greens: 4 },
      { hydroponics: 20 },
      [null, null],
    ]);
  });

  test("grow lights make beds 10% faster, and auto-replant plants again while there is water", () => {
    const state = squat(
      { growroom: 1 },
      {
        beds: [{ crop: "greens", progressMs: 0 }, null],
        unlocks: ["grow-lights", "auto-replant"],
        items: { water: 2 },
      },
    );
    expect([Math.round(growthSpeed(state) * 100), run(state, 1363)]).toEqual([110, []]);
    run(state, 1);
    expect([state.items, state.beds]).toEqual([
      { water: 0, greens: 4 },
      [{ crop: "greens", progressMs: 0 }, null],
    ]);
    run(state, 1364);
    expect([state.items, state.beds]).toEqual([{ water: 0, greens: 8 }, [null, null]]);
  });

  test("a crew member cooks 2 greens and 1 water into a meal in 5 s", () => {
    const state = squat({ growroom: 1 }, { items: { greens: 2, water: 1 } }, "meals");
    run(state, 25);
    expect([state.items, state.xp]).toEqual([{ greens: 0, water: 0, meal: 1 }, { hydroponics: 8 }]);
  });
});

describe("meals", () => {
  test("someone working eats one and is 10% faster for an hour of work", () => {
    const state = squat({ lockers: 5 }, { items: { meal: 2 } }, "ewaste-dump");
    run(state, 1);
    expect([state.items, state.fed, state.jobs["ana-petrov"]?.progressMs]).toEqual([
      { meal: 1 },
      { "ana-petrov": 17_999 },
      226,
    ]);
    // 13 more ticks of 226 ms fill the 3 s bar: 14 ticks instead of 15
    run(state, 13);
    expect([state.items, state.fed]).toEqual([{ meal: 1, "e-waste": 1 }, { "ana-petrov": 17_986 }]);
    run(state, 17_986);
    expect([state.items.meal, state.fed]).toEqual([1, { "ana-petrov": 0 }]);
    run(state, 1);
    expect([state.items.meal, state.fed]).toEqual([0, { "ana-petrov": 17_999 }]);
  });

  test("nobody eats while idle, and without meals work goes on at its usual pace", () => {
    const idle = squat({}, { items: { meal: 1 } });
    run(idle, 100);
    const hungry = squat({}, {}, "ewaste-dump");
    run(hungry, 15);
    expect([idle.items, idle.fed, hungry.items, hungry.fed]).toEqual([
      { meal: 1 },
      {},
      { "e-waste": 1 },
      {},
    ]);
  });
});
