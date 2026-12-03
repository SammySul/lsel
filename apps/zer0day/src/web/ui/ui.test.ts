import { describe, expect, test } from "bun:test";
import { mapOf, type NodeId } from "../../sim/map.ts";
import { span, stacks } from "./format.ts";
import { noticeFor as notice } from "./notices.ts";

const noticeFor = (event: Parameters<typeof notice>[0]) => notice(event, mapOf(7));

describe("formatting", () => {
  test("bars and costs read as people write them", () => {
    expect([
      span(3000),
      span(600_000),
      span(5_400_000),
      stacks([
        { item: "chips", amount: 20 },
        { item: "water", amount: 1000 },
      ]),
      stacks([
        { item: "implant", amount: 1 },
        { item: "meal", amount: 5 },
      ]),
    ]).toEqual(["3.0 s", "10:00", "1:30:00", "20 chips, 1,000 water", "1 implant, 5 meals"]);
  });
});

describe("notices", () => {
  test("say what was reached, built or who joined", () => {
    expect([
      noticeFor({ kind: "level-up", department: "buildout", level: 5 }),
      noticeFor({ kind: "mastery-step", action: "ewaste-dump", level: 10 }),
      noticeFor({ kind: "room-built", room: "bunks", level: 1 }),
      noticeFor({ kind: "crew-joined", crew: "ines-duarte" }),
      noticeFor({ kind: "unlocked", unlock: "badge-cloner" }),
      noticeFor({ kind: "node-revealed", node: 1 as NodeId }),
      noticeFor({ kind: "node-claimed", node: 2 as NodeId }),
    ]).toEqual([
      "Build-out level 5",
      "E-waste dump mastery 10",
      "Bunks I built",
      "Ines Duarte joined the crew",
      "Badge cloner ready",
      "Block 1 traced",
      "Block 2 is yours",
    ]);
  });

  test("stay quiet for what happens every few seconds", () => {
    expect([
      noticeFor({ kind: "action-done", crew: "ana-petrov", action: "ewaste-dump" }),
      noticeFor({ kind: "job-started", crew: "ana-petrov", action: "ewaste-dump" }),
      noticeFor({ kind: "job-stopped", crew: "ana-petrov" }),
      noticeFor({ kind: "job-waiting", crew: "ana-petrov", action: "chips" }),
      noticeFor({ kind: "planted", bed: 0, crop: "greens" }),
      noticeFor({ kind: "harvested", bed: 0, crop: "greens" }),
      noticeFor({ kind: "cell-changed", node: 2 as NodeId }),
    ]).toEqual([null, null, null, null, null, null, null]);
  });
});
