import { describe, expect, test } from "bun:test";
import { mapOf, type NodeId } from "../../sim/map.ts";
import { span, stacks } from "./format.ts";
import { noticeFor as notice } from "./notices.ts";
import { summaryLines } from "./summary.ts";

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
      noticeFor({ kind: "skill-up", skill: "flood", level: 3 }),
      noticeFor({ kind: "vault-cleared", vault: "tollbooth" }),
      noticeFor({ kind: "vault-cleared", vault: "root" }),
      noticeFor({ kind: "op-lost", botnet: 0, node: 1 as NodeId }),
      noticeFor({ kind: "botnet-home", botnet: 0 }),
    ]).toEqual([
      "Build-out level 5",
      "E-waste dump mastery 10",
      "Bunks I built",
      "Ines Duarte joined the crew",
      "Badge cloner ready",
      "Block 1 traced",
      "Block 2 is yours",
      "Floods level 3",
      "The Tollbooth cleared",
      "Root process offline. The net is yours",
      "Knocked offline at Block 1",
      "The botnet is home",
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
      noticeFor({ kind: "group-beaten", botnet: 0, node: 2 as NodeId }),
      noticeFor({ kind: "bot-offline", botnet: 0, bot: 0 }),
      noticeFor({ kind: "botnet-launched", botnet: 0, node: 2 as NodeId }),
    ]).toEqual([null, null, null, null, null, null, null, null, null, null]);
  });
});

describe("the away summary's lines", () => {
  test("lead with what was won: a node taken, a vault cleared, ops levels, then what was made and used", () => {
    expect(
      summaryLines(
        {
          awayMs: 3_600_000,
          items: [
            { item: "coin", change: 210 },
            { item: "burner", change: -2 },
            { item: "patch", change: -1 },
          ],
          levels: [],
          rooms: [],
          unlocks: [],
          crew: [],
          traced: [],
          claimed: [1 as NodeId],
          skills: [{ skill: "command", from: 9, to: 10 }],
          vaults: ["pawn-shop"],
          full: [],
        },
        mapOf(7),
      ),
    ).toEqual([
      "Block 1 is yours",
      "The Pawn shop cleared",
      "Command level 9 to 10",
      "Made 210 coin",
      "Used 2 burners, 1 patch",
    ]);
  });
});
