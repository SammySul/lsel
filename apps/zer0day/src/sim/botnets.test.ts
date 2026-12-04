import { describe, expect, test } from "bun:test";
import { edge } from "../content/ops.ts";
import { botSlots, botStats, launchBlock, opsAt, route, vaultAt } from "./botnets.ts";
import { apply } from "./commands.ts";
import { run, squat } from "./fixture.ts";
import { LEVELS } from "./levels.ts";
import { HOME, type NodeId } from "./map.ts";
import type { Bot, GameState } from "./state.ts";

// seed 7: Block 1 is the gangs' and has the Pawn shop, Blocks 2 to 4 are unclaimed, Block 4 has the Tollbooth; Grid 3 is the Commons', past Block 2
const [BLOCK_1, BLOCK_2, BLOCK_4, GRID_3] = [1, 2, 4, 7] as [NodeId, NodeId, NodeId, NodeId];

const board = (payload: Bot["payloads"][number]["id"], ...defenses: Bot["defenses"]): Bot => ({
  rig: "board",
  payloads: [{ id: payload, cooldownMs: 0 }],
  defenses,
  uptime: 180,
  firewall: 60,
  patchMs: 0,
});

/** A floor with an Uplink, the block traced, and a botnet of these bots at home. */
const net = (bots: Bot[] = [], setup: Partial<GameState> = {}) =>
  squat(
    { uplink: 1 },
    {
      botnets: [{ bots, op: null }],
      revealed: [HOME, BLOCK_1, BLOCK_2, 3 as NodeId, BLOCK_4, GRID_3],
      ...setup,
    },
  );

const launch = (state: GameState, op: "sweep" | "garrison" | "vault", node: NodeId) =>
  apply(state, { kind: "launch", botnet: 0, op, node });

/** A botnet's bots as [uptime, firewall], rounded. */
const health = (state: GameState) =>
  state.botnets[0]?.bots.map((bot) => [Math.round(bot.uptime), Math.round(bot.firewall)]);

/** Ticks until `done`, giving up after an hour, and returns the kinds of what happened. */
function until(state: GameState, done: (state: GameState) => boolean): string[] {
  const kinds: string[] = [];
  for (let i = 0; i < 18_000 && !done(state); i++) {
    for (const event of run(state, 1)) kinds.push(event.kind);
  }
  return kinds;
}

const home = (state: GameState) => state.botnets[0]?.op === null;

/** What a test of an op's outcome reads: not the level-ups and knockouts on the way. */
const told = (kind: string) => kind !== "skill-up" && kind !== "bot-offline";

/** Sets the first bot's uptime, and its firewall if given, as a fight would have left them. */
function hurt(state: GameState, uptime: number, firewall?: number): void {
  const bot = state.botnets[0]?.bots[0];
  if (bot === undefined) throw new Error("no bot");
  bot.uptime = uptime;
  if (firewall !== undefined) bot.firewall = firewall;
}

describe("a botnet", () => {
  test("comes with Uplink I: building it gives one, empty and at home", () => {
    const state = squat(
      {},
      { items: { parts: 30, chips: 40 }, xp: { buildout: LEVELS.toReachNext(10) ?? 0 } },
      "uplink-1",
    );
    expect(state.botnets).toEqual([]);
    // 25 minutes at Ana's 206 ms a tick
    const built = run(state, 7282).filter((event) => event.kind === "room-built");
    expect([built, state.botnets]).toEqual([
      [{ kind: "room-built", room: "uplink", level: 1 }],
      [{ bots: [], op: null }],
    ]);
  });

  test("takes a board from the lockers as a bot: one at first, a second at Command 10", () => {
    const state = net([], { items: { board: 3 } });
    const add = () => apply(state, { kind: "add-bot", botnet: 0, rig: "board" });
    expect([add(), add(), botSlots(state), state.items.board]).toEqual([
      [{ kind: "botnet-changed", botnet: 0 }],
      [],
      1,
      2,
    ]);
    state.ops.command = 816;
    expect([botSlots(state), add().length, add().length, state.items.board]).toEqual([2, 1, 0, 1]);
    expect(state.botnets[0]?.bots).toEqual([
      { rig: "board", payloads: [], defenses: [], uptime: 180, firewall: 60, patchMs: 0 },
      { rig: "board", payloads: [], defenses: [], uptime: 180, firewall: 60, patchMs: 0 },
    ]);
  });

  test("a board carries one payload and one defense: fitting another sends the first back", () => {
    const state = net([board("ping-flood")], {
      items: { "spam-run": 1, lockdown: 1, "proxy-chain": 1 },
    });
    const fit = (item: "spam-run" | "lockdown" | "proxy-chain") =>
      apply(state, { kind: "fit", botnet: 0, bot: 0, item }).length;
    expect([fit("spam-run"), fit("lockdown"), fit("proxy-chain"), fit("lockdown")]).toEqual([
      1, 1, 1, 1,
    ]);
    expect([state.botnets[0]?.bots[0], state.items]).toEqual([
      { ...board("spam-run", "lockdown"), payloads: [{ id: "spam-run", cooldownMs: 2000 }] },
      { "spam-run": 0, lockdown: 0, "proxy-chain": 1, "ping-flood": 1 },
    ]);
    expect(apply(state, { kind: "unfit", botnet: 0, bot: 0, item: "lockdown" }).length).toBe(1);
    expect([state.botnets[0]?.bots[0]?.defenses, state.items.lockdown]).toEqual([[], 1]);
  });

  test("a defense adds to its rig, and the bot leans on its type", () => {
    expect([
      botStats(board("ping-flood")),
      botStats(board("ping-flood", "packet-filter")),
      botStats(board("ping-flood", "lockdown")),
      botStats(board("ping-flood", "proxy-chain")),
    ]).toEqual([
      { uptime: 180, firewall: 60, hardening: 0, stealth: 0.05, lean: null },
      { uptime: 180, firewall: 105, hardening: 0, stealth: 0.05, lean: "firewall" },
      { uptime: 180, firewall: 60, hardening: 4, stealth: 0.05, lean: "hardening" },
      { uptime: 180, firewall: 60, hardening: 0, stealth: 0.25, lean: "stealth" },
    ]);
  });

  test("floods beat firewalls, exploits hardening and lures stealth, and each is weak against one", () => {
    expect([
      [edge("flood", "firewall"), edge("flood", "hardening"), edge("flood", "stealth")],
      [edge("exploit", "firewall"), edge("exploit", "hardening"), edge("exploit", "stealth")],
      [edge("lure", "firewall"), edge("lure", "hardening"), edge("lure", "stealth")],
      edge("lure", null),
    ]).toEqual([[1.5, 1, 0.75], [0.75, 1.5, 1], [1, 0.75, 1.5], 1]);
  });
});

describe("where a botnet can go", () => {
  test("a node no faction holds can be swept, a gang's or a faction's garrison hit, and a vault run where one is", () => {
    const state = net();
    expect([
      opsAt(state, HOME),
      opsAt(state, BLOCK_1),
      opsAt(state, BLOCK_2),
      opsAt(state, BLOCK_4),
      opsAt(state, GRID_3),
      opsAt(state, 8 as NodeId),
    ]).toEqual([
      [],
      ["sweep", "garrison", "vault"],
      ["sweep"],
      ["sweep", "vault"],
      ["garrison"],
      [],
    ]);
    expect([vaultAt(7, BLOCK_1), vaultAt(7, BLOCK_4), vaultAt(7, BLOCK_2)]).toEqual([
      "pawn-shop",
      "tollbooth",
      undefined,
    ]);
  });

  test("the way there runs over traced links only", () => {
    const state = net();
    expect([route(state, BLOCK_2), route(state, GRID_3), route(state, 8 as NodeId)]).toEqual([
      [BLOCK_2],
      [BLOCK_2, GRID_3],
      null,
    ]);
    // Grid 3 has a link to Block 3 as well, and to nothing else that is traced
    state.revealed = [HOME, GRID_3];
    expect(route(state, GRID_3)).toBeNull();
  });

  test("it stays home without a bot, a payload or a burner for every hop, and says which", () => {
    const state = net();
    const block = () => launchBlock(state, 0, "sweep", BLOCK_2);
    expect([block(), launchBlock(state, 0, "garrison", BLOCK_2)]).toEqual([
      { kind: "no-bots" },
      { kind: "no-target" },
    ]);
    state.botnets = [{ bots: [{ ...board("ping-flood"), payloads: [] }], op: null }];
    expect(block()).toEqual({ kind: "no-payload" });
    state.botnets = [{ bots: [board("ping-flood")], op: null }];
    expect([block(), launch(state, "sweep", BLOCK_2)]).toEqual([{ kind: "burners", needs: 1 }, []]);
    state.items.burner = 1;
    expect([block(), launch(state, "sweep", BLOCK_2), state.items.burner, block()]).toEqual([
      null,
      [{ kind: "botnet-launched", botnet: 0, node: BLOCK_2 }],
      0,
      { kind: "out" },
    ]);
  });
});

describe("an op", () => {
  test("takes 5 seconds a hop to arrive, then meets its first group", () => {
    const state = net([board("spam-run")], { items: { burner: 1 } });
    launch(state, "sweep", BLOCK_2);
    run(state, 24);
    expect(state.botnets[0]?.op).toEqual({
      kind: "sweep",
      node: BLOCK_2,
      phase: "out",
      hops: 1,
      waitMs: 200,
      wave: 0,
      foes: [],
    });
    run(state, 1);
    expect(state.botnets[0]?.op).toEqual({
      kind: "sweep",
      node: BLOCK_2,
      phase: "fight",
      hops: 1,
      waitMs: 0,
      wave: 0,
      foes: [{ kind: "lookout", uptime: 54, firewall: 0, cooldownMs: 3000 }],
    });
  });

  test("a spam run lands every 2 seconds, half again as hard on a lookout; its lures land on the firewall first", () => {
    const state = net([board("spam-run")], { items: { burner: 1 } });
    launch(state, "sweep", BLOCK_2);
    run(state, 25);
    // 9 to 15 times 1.5 is 14 to 23 a hit; the lookout answers with 6 to 12 every 3 seconds
    run(state, 10);
    expect([state.botnets[0]?.op?.foes[0]?.uptime, health(state)]).toEqual([32, [[180, 60]]]);
    run(state, 5);
    expect([state.botnets[0]?.op?.foes[0]?.uptime, health(state)]).toEqual([32, [[180, 51]]]);
  });

  test("a beaten group pays loot and Command XP, and a sweep meets the next after 3 seconds", () => {
    const state = net([board("spam-run")], { items: { burner: 1 } });
    launch(state, "sweep", BLOCK_2);
    const events = run(state, 55);
    expect([events, state.botnets[0]?.op?.foes, state.items, state.ops.command]).toEqual([
      [{ kind: "group-beaten", botnet: 0, node: BLOCK_2 }],
      [],
      { burner: 0, chips: 2 },
      10,
    ]);
    run(state, 14);
    expect(state.botnets[0]?.op?.foes).toEqual([]);
    run(state, 1);
    expect([state.botnets[0]?.op?.wave, state.botnets[0]?.op?.foes]).toEqual([
      1,
      [{ kind: "tagger", uptime: 36, firewall: 42, cooldownMs: 2000 }],
    ]);
  });

  test("a bot under 40% uptime takes a patch for 40% of it, and no other for 30 seconds", () => {
    const state = net([board("spam-run")], { items: { burner: 1, patch: 2 } });
    launch(state, "sweep", BLOCK_2);
    run(state, 25);
    hurt(state, 70);
    run(state, 1);
    expect([health(state), state.items.patch, state.botnets[0]?.bots[0]?.patchMs]).toEqual([
      [[142, 60]],
      1,
      30_000,
    ]);
    hurt(state, 50);
    run(state, 149);
    expect([state.items.patch, state.botnets[0]?.bots[0]?.patchMs]).toEqual([1, 200]);
    run(state, 1);
    expect([state.items.patch, state.botnets[0]?.bots[0]?.patchMs]).toEqual([0, 30_000]);
  });

  test("set to 0%, nothing is patched", () => {
    const state = net([board("spam-run")], { items: { burner: 1, patch: 2 } });
    expect(apply(state, { kind: "set-patch", share: 0 })).toEqual([]);
    // a share that is not one of the steps is refused
    expect(apply(state, { kind: "set-patch", share: 0.5 })).toEqual([]);
    expect(state.patchAt).toBe(0);
    launch(state, "sweep", BLOCK_2);
    run(state, 25);
    hurt(state, 70);
    run(state, 5);
    expect([health(state), state.items.patch]).toEqual([[[70, 60]], 2]);
  });

  test("with every bot knocked offline it is lost: the botnet comes home and is whole again in 2 minutes", () => {
    const state = net([board("spam-run")], { items: { burner: 2 }, patchAt: 0 });
    launch(state, "garrison", BLOCK_1);
    run(state, 25);
    hurt(state, 1, 0);
    const kinds = until(state, home);
    expect([kinds, health(state), state.cells]).toEqual([
      ["bot-offline", "op-lost", "botnet-home"],
      [[0, 0]],
      [],
    ]);
    expect(launchBlock(state, 0, "garrison", BLOCK_1)).toEqual({ kind: "rebuilding" });
    run(state, 599);
    expect([health(state), launchBlock(state, 0, "garrison", BLOCK_1)]).toEqual([
      [[180, 60]],
      { kind: "rebuilding" },
    ]);
    run(state, 1);
    expect(launchBlock(state, 0, "garrison", BLOCK_1)).toBeNull();
  });

  test("a garrison beaten wave by wave makes the node yours, with a cell to set up", () => {
    const state = net([board("spam-run", "lockdown"), board("fuzzer", "proxy-chain")], {
      items: { burner: 1 },
      ops: { command: 816 },
    });
    launch(state, "garrison", BLOCK_1);
    const kinds = until(state, home).filter(told);
    expect([kinds, state.cells, opsAt(state, BLOCK_1)]).toEqual([
      ["group-beaten", "group-beaten", "group-beaten", "node-claimed", "botnet-home"],
      [{ node: BLOCK_1, spec: null, addons: [], stored: 0 }],
      ["sweep", "vault"],
    ]);
  });

  test("a vault's first clear pays its reward and its unique piece, once", () => {
    const bots = () => [board("spam-run", "lockdown"), board("spear-phish", "lockdown")];
    const state = net(bots(), { items: { burner: 2, patch: 10 }, ops: { command: 816 } });
    launch(state, "vault", BLOCK_1);
    const kinds = until(state, home).filter(told);
    expect([kinds, state.vaults, state.items["brokers-ledger"]]).toEqual([
      ["group-beaten", "group-beaten", "group-beaten", "vault-cleared", "botnet-home"],
      ["pawn-shop"],
      1,
    ]);
    const coin = state.items.coin ?? 0;
    state.botnets = [{ bots: bots(), op: null }];
    launch(state, "vault", BLOCK_1);
    const again = until(state, home).filter(told);
    expect([again, state.vaults, state.items["brokers-ledger"]]).toEqual([
      ["group-beaten", "group-beaten", "group-beaten", "botnet-home"],
      ["pawn-shop"],
      1,
    ]);
    // the Broker's 60 coin is loot, paid every time; the vault's 150 is not
    expect((state.items.coin ?? 0) - coin).toBeLessThan(150);
  });

  test("recalled from a fight it takes the whole way home; from the way out, only as far as it got", () => {
    const far = net([board("spam-run")], { items: { burner: 4 } });
    far.cells = [{ node: BLOCK_2, spec: null, addons: [], stored: 0 }];
    far.revealed.push(6 as NodeId);
    // Grid 2 is the gangs', two hops out by Block 1 or Block 2
    launch(far, "sweep", 6 as NodeId);
    run(far, 10);
    expect(apply(far, { kind: "recall", botnet: 0 })).toEqual([
      { kind: "botnet-recalled", botnet: 0 },
    ]);
    expect([far.botnets[0]?.op?.phase, far.botnets[0]?.op?.waitMs, far.items.burner]).toEqual([
      "back",
      2000,
      2,
    ]);
    expect(run(far, 10)).toEqual([{ kind: "botnet-home", botnet: 0 }]);

    const near = net([board("spam-run")], { items: { burner: 1 } });
    launch(near, "sweep", BLOCK_2);
    run(near, 30);
    apply(near, { kind: "recall", botnet: 0 });
    expect([
      near.botnets[0]?.op?.phase,
      near.botnets[0]?.op?.waitMs,
      near.botnets[0]?.op?.foes,
    ]).toEqual(["back", 5000, []]);
    expect(apply(near, { kind: "recall", botnet: 0 })).toEqual([]);
  });

  test("formation order decides who is hit: the first bot online takes it all", () => {
    const state = net([board("spam-run"), board("spam-run")], { items: { burner: 1 } });
    launch(state, "sweep", BLOCK_2);
    run(state, 40);
    // one hit of 6 to 12, on the first bot's firewall
    expect(health(state)).toEqual([
      [180, 52],
      [180, 60],
    ]);
    expect(apply(state, { kind: "move-bot", botnet: 0, bot: 1, by: -1 })).toEqual([
      { kind: "botnet-changed", botnet: 0 },
    ]);
    expect(health(state)).toEqual([
      [180, 60],
      [180, 52],
    ]);
  });

  test("gear changes hands only at home", () => {
    const state = net([board("spam-run")], { items: { burner: 1, board: 1, lockdown: 1 } });
    state.ops.command = 816;
    launch(state, "sweep", BLOCK_2);
    expect([
      apply(state, { kind: "add-bot", botnet: 0, rig: "board" }),
      apply(state, { kind: "fit", botnet: 0, bot: 0, item: "lockdown" }),
      apply(state, { kind: "unfit", botnet: 0, bot: 0, item: "spam-run" }),
      state.items,
    ]).toEqual([[], [], [], { burner: 0, board: 1, lockdown: 1 }]);
  });

  test("a laptop carries two payloads: a select per slot swaps only its own", () => {
    const state = net([], { items: { laptop: 1, "ping-flood": 1, fuzzer: 1, "spam-run": 1 } });
    apply(state, { kind: "add-bot", botnet: 0, rig: "laptop" });
    apply(state, { kind: "fit", botnet: 0, bot: 0, item: "ping-flood" });
    apply(state, { kind: "fit", botnet: 0, bot: 0, item: "fuzzer" });
    apply(state, { kind: "fit", botnet: 0, bot: 0, item: "spam-run", slot: 0 });
    const bot = state.botnets[0]?.bots[0];
    expect([bot?.payloads.map((p) => p.id), bot?.uptime, state.items]).toEqual([
      ["spam-run", "fuzzer"],
      200,
      { laptop: 0, "ping-flood": 1, fuzzer: 0, "spam-run": 0 },
    ]);
  });
});
