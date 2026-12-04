import { describe, expect, test } from "bun:test";
import { ACTIONS, type ActionId } from "../content/actions.ts";
import { CAPSTONES } from "../content/capstones.ts";
import { DEPARTMENT_IDS } from "../content/departments.ts";
import { idsOf } from "../content/table.ts";
import { assign, run, squat } from "./fixture.ts";
import { LEVELS } from "./levels.ts";
import { HOME, type NodeId } from "./map.ts";
import { MASTERY } from "./mastery.ts";
import { actionLock, actionShown, bonusChance, growthSpeed, inputsOf, speedOf } from "./rules.ts";
import type { GameState } from "./state.ts";

const CAPSTONE_IDS = idsOf(CAPSTONES);
const ROOMS: GameState["rooms"] = {
  workbench: 1,
  growroom: 1,
  antenna: 1,
  desk: 1,
  "faraday-cage": 1,
  "dead-drop": 1,
};

/** Every department open, all at `level`. */
const floor = (level: number, setup: Partial<GameState> = {}) =>
  squat(ROOMS, {
    unlocks: ["badge-cloner"],
    xp: Object.fromEntries(DEPARTMENT_IDS.map((d) => [d, LEVELS.toReachNext(level - 1) ?? 0])),
    ...setup,
  });

const pct = (n: number) => Math.round(n * 100);

describe("capstones", () => {
  test("each department has one, open at level 90 and listed until it is made", () => {
    const at89 = floor(89);
    const at90 = floor(90);
    const made = floor(90, { unlocks: ["badge-cloner", ...CAPSTONE_IDS] });
    expect(
      CAPSTONE_IDS.map((id) => [
        ACTIONS[id].department,
        ACTIONS[id].name,
        actionLock(at89, id),
        actionShown(at90, id) && actionLock(at90, id),
        actionShown(made, id),
      ]),
    ).toEqual([
      ["scavenging", "Hand truck", { kind: "level", level: 90 }, null, false],
      ["breakins", "Master key", { kind: "level", level: 90 }, null, false],
      ["lifting", "SIM splitter", { kind: "level", level: 90 }, null, false],
      ["hydroponics", "CO2 tank", { kind: "level", level: 90 }, null, false],
      ["cleaning", "Solvent still", { kind: "level", level: 90 }, null, false],
      ["hardware", "Pick-and-place", { kind: "level", level: 90 }, null, false],
      ["buildout", "Scissor lift", { kind: "level", level: 90 }, null, false],
      ["recon", "Dish array", { kind: "level", level: 90 }, null, false],
      ["dev", "sh4red-l1b.so", { kind: "level", level: 90 }, null, false],
      ["fencing", "Buyer list", { kind: "level", level: 90 }, null, false],
    ]);
  });

  test("Hand truck: a 3 s e-waste run brings back 2", () => {
    const state = squat({}, { unlocks: ["hand-truck"] }, "ewaste-dump");
    run(state, 15);
    expect(state.items).toEqual({ "e-waste": 2 });
  });

  test("Master key: an office park haul is two finds", () => {
    const state = squat(ROOMS, { unlocks: ["badge-cloner", "master-key"] }, "office-park");
    run(state, 25);
    const finds = Object.values(state.items).reduce((t, n) => t + n, 0);
    expect(finds).toBe(2);
  });

  test("SIM splitter: 2 handsets clean into 2 burners", () => {
    const state = squat({}, { unlocks: ["sim-splitter"], items: { handsets: 2 } }, "burner");
    run(state, 20);
    expect(state.items).toEqual({ handsets: 0, burner: 2 });
  });

  test("CO2 tank: greens grow in 2.5 minutes, not 5", () => {
    const state = squat(
      { growroom: 1 },
      { unlocks: ["co2-tank"], beds: [{ crop: "greens", progressMs: 0 }, null] },
    );
    expect([pct(growthSpeed(state)), run(state, 749)]).toEqual([200, []]);
    expect(run(state, 1)).toEqual([{ kind: "harvested", bed: 0, crop: "greens" }]);
  });

  test("Solvent still: chips at mastery 10 keep their input 10% of the time, not 5%", () => {
    const mastery = { chips: MASTERY.toReachNext(9) ?? 0 };
    const chance = (unlocks: GameState["unlocks"]) =>
      pct(bonusChance(squat({}, { unlocks, mastery }), "chips"));
    expect([chance([]), chance(["solvent-still"])]).toEqual([5, 10]);
  });

  test("Pick-and-place, Scissor lift and Dish array double the pace of their work only", () => {
    const state = squat(ROOMS, { unlocks: ["pick-and-place", "scissor-lift", "dish-array"] });
    const ids: ActionId[] = [
      "ping-flood",
      "packet-filter",
      "parts",
      "bunks-1",
      "implant",
      "trace",
      "scan-block",
    ];
    expect(ids.map((id) => pct(speedOf(state, "ana-petrov", id)))).toEqual([
      206, 206, 103, 206, 103, 206, 103,
    ]);
  });

  test("sh4red-l1b.so: Dev's tools cost half the data", () => {
    const state = squat(ROOMS, { unlocks: ["shared-lib"] });
    expect([inputsOf(state, ACTIONS.hotfix), inputsOf(state, ACTIONS["dump-map"])]).toEqual([
      [{ item: "data", amount: 75 }],
      [{ item: "data", amount: 15 }],
    ]);
  });

  test("Buyer list: 10 chips sell for 50 coin, not 40", () => {
    const state = squat(
      { "dead-drop": 1 },
      { unlocks: ["buyer-list"], items: { chips: 10 }, revealed: [HOME, 2, 7] as NodeId[] },
    );
    assign(state, "sell-chips");
    run(state, 146);
    expect(state.items).toEqual({ chips: 0, coin: 50 });
  });
});
