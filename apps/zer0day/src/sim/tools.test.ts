import { describe, expect, test } from "bun:test";
import { apply } from "./commands.ts";
import { run, squat } from "./fixture.ts";
import { HOME, type NodeId } from "./map.ts";
import { actionShown, cellSlots } from "./rules.ts";
import type { Bot, GameState } from "./state.ts";

// seed 7: Blocks 2 to 4 are unclaimed, a link from home; Grid 3 is the Commons', past Block 2
const [BLOCK_2, GRID_3] = [2, 7] as [NodeId, NodeId];

const board = (payload: Bot["payloads"][number]["id"]): Bot => ({
  rig: "board",
  payloads: [{ id: payload, cooldownMs: 0 }],
  defenses: [],
  uptime: 180,
  firewall: 60,
  patchMs: 0,
});

/** A floor with an Uplink, Dev's tools in `unlocks`, and a botnet of one board at home. */
const net = (unlocks: GameState["unlocks"], setup: Partial<GameState> = {}) =>
  squat(
    { uplink: 1 },
    {
      unlocks,
      botnets: [{ bots: [board("spam-run")], op: null }],
      revealed: [HOME, BLOCK_2, GRID_3],
      items: { burner: 2, patch: 1 },
      ...setup,
    },
  );

const launch = (state: GameState, node: NodeId) =>
  apply(state, { kind: "launch", botnet: 0, op: "sweep", node });

const bot = (state: GameState) => {
  const first = state.botnets[0]?.bots[0];
  if (first === undefined) throw new Error("no bot");
  return first;
};

describe("Dev's botnet tools", () => {
  test("are listed once there is an Uplink", () => {
    const desk = (rooms: GameState["rooms"]) => squat({ desk: 1, ...rooms });
    expect([
      actionShown(desk({}), "hotfix"),
      actionShown(desk({ uplink: 1 }), "hotfix"),
      actionShown(desk({ uplink: 1 }), "dump-map"),
    ]).toEqual([false, true, true]);
  });

  test("h0tf1x.diff: a patch gives back 50% of a bot's uptime, not 40%", () => {
    const uptimes = [[], ["hotfix"] as const].map((unlocks) => {
      const state = net([...unlocks]);
      launch(state, BLOCK_2);
      run(state, 25);
      bot(state).uptime = 70;
      run(state, 1);
      return Math.round(bot(state).uptime);
    });
    expect(uptimes).toEqual([142, 160]);
  });

  test("r0ute-t4ble.conf: a hop takes 4 seconds, not 5, out and back", () => {
    const state = net(["route-table"]);
    launch(state, BLOCK_2);
    const out = state.botnets[0]?.op?.waitMs;
    run(state, 20);
    const phase = state.botnets[0]?.op?.phase;
    apply(state, { kind: "recall", botnet: 0 });
    expect([out, phase, state.botnets[0]?.op?.waitMs]).toEqual([4000, "fight", 4000]);
  });

  test("b41t-k1t.html: lures hit 10% harder", () => {
    const lookout = [[], ["bait-kit"] as const].map((unlocks) => {
      const state = net([...unlocks]);
      launch(state, BLOCK_2);
      run(state, 35);
      return state.botnets[0]?.op?.foes[0]?.uptime;
    });
    // the same roll lands for 22, then for 25
    expect(lookout).toEqual([32, 29]);
  });

  test("r3image.iso: a bot at home is whole again in 80 seconds, not 120", () => {
    const ticks = [[], ["reimage"] as const].map((unlocks) => {
      const state = net([...unlocks]);
      bot(state).uptime = 0;
      let n = 0;
      for (; bot(state).uptime < 180; n++) run(state, 1);
      return n;
    });
    // 0.45 of uptime a tick adds up a hair short of 180 on the 400th
    expect(ticks).toEqual([600, 401]);
  });

  test("iptabl3s.rules: a bot's firewall comes back 3% a second, not 2%", () => {
    const firewalls = [[], ["iptables"] as const].map((unlocks) => {
      const state = net([...unlocks]);
      launch(state, BLOCK_2);
      bot(state).firewall = 0;
      run(state, 5);
      return Math.round(bot(state).firewall * 10) / 10;
    });
    expect(firewalls).toEqual([1.2, 1.8]);
  });

  test("m0dul4r.yaml: every cell takes a fourth add-on", () => {
    const install = (state: GameState) =>
      apply(state, { kind: "install", node: BLOCK_2, addon: "stash" }).length;
    const filled = [[], ["modular"] as const].map((unlocks) => {
      const state = net([...unlocks], {
        items: { "stash-kit": 5 },
        cells: [{ node: BLOCK_2, spec: null, addons: [], stored: 0 }],
      });
      return [cellSlots(state), [1, 2, 3, 4, 5].map(() => install(state))];
    });
    expect(filled).toEqual([
      [3, [1, 1, 1, 0, 0]],
      [4, [1, 1, 1, 1, 0]],
    ]);
  });
});
