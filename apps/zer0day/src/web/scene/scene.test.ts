import { describe, expect, test } from "bun:test";
import { apply } from "../../sim/commands.ts";
import type { NodeId } from "../../sim/map.ts";
import { type GameState, newGame } from "../../sim/state.ts";
import { tick } from "../../sim/tick.ts";
import { drawFloor } from "./floor.ts";
import { activityOf, describeScene } from "./frame.ts";
import { drawMap } from "./netmap.ts";
import { describeOps, drawOps } from "./ops.ts";
import { screen } from "./screen.ts";

function floor(state: GameState, cols: number, rows: number, timeMs: number | null = null) {
  const text = screen(cols, rows);
  drawFloor(text, {
    state,
    activity: activityOf(state, 0),
    timeMs: timeMs ?? 0,
    still: timeMs === null,
  });
  return text.text();
}

function map(state: GameState, selected: number, timeMs: number | null = null) {
  const text = screen(60, 14);
  drawMap(text, {
    state,
    selected: selected as NodeId,
    timeMs: timeMs ?? 0,
    still: timeMs === null,
  });
  return text.text();
}

const GRID_2 = 6 as NodeId;

/** A floor with an Uplink and a Rack room, two fitted boards at home and one in the lockers; Grid 2 is the gangs', two hops out. */
function net(): GameState {
  const state = newGame(7);
  state.rooms = { ...state.rooms, uplink: 1, "rack-room": 1 };
  state.revealed = [0, 1, 2, 3, 4, 6] as NodeId[];
  state.items = { board: 1, burner: 6, patch: 3 };
  state.ops = { command: 816 };
  const bot = (payload: "spam-run" | "fuzzer", defense: "lockdown" | "proxy-chain") => ({
    rig: "board" as const,
    payloads: [{ id: payload, cooldownMs: 0 }],
    defenses: [defense],
    uptime: 180,
    firewall: 60,
    patchMs: 0,
  });
  state.botnets = [{ bots: [bot("spam-run", "lockdown"), bot("fuzzer", "proxy-chain")], op: null }];
  return state;
}

function ops(state: GameState, cols: number, rows: number, timeMs: number | null = null) {
  const text = screen(cols, rows);
  drawOps(text, { state, botnet: 0, timeMs: timeMs ?? 0, still: timeMs === null });
  return text.text();
}

/** A game with four at work: a break-in, lifting, a scan and one of Dev's tools, two seconds in. */
function busy(): GameState {
  const state = newGame(7);
  state.crew.push("ines-duarte", "tomas-greer", "carla-voss");
  state.rooms = { ...state.rooms, bunks: 3, workbench: 1, growroom: 1, antenna: 1, desk: 1 };
  state.rooms["faraday-cage"] = 1;
  state.unlocks.push("badge-cloner");
  state.items = { data: 30 };
  state.beds = [{ crop: "greens", progressMs: 150_000 }, null];
  apply(state, { kind: "assign", crew: "ana-petrov", action: "office-park" });
  apply(state, { kind: "assign", crew: "ines-duarte", action: "lift-handsets" });
  apply(state, { kind: "assign", crew: "tomas-greer", action: "scan-block" });
  apply(state, { kind: "assign", crew: "carla-voss", action: "dump-map" });
  for (let i = 0; i < 10; i++) tick(state);
  return state;
}

describe("a screen", () => {
  test("drops what is written past its edges, and groups a row into runs of one tone", () => {
    const text = screen(6, 2);
    text.put(-1, 0, "abc", "accent");
    text.put(4, 1, "xyz", "sub");
    text.put(1, 1, "q");
    expect([text.text(), text.runs()]).toEqual([
      ["bc", " q  xy"],
      [
        [{ text: "bc    ", tone: "accent" }],
        [
          { text: " ", tone: "dim" },
          { text: "q  ", tone: "text" },
          { text: "xy", tone: "sub" },
        ],
      ],
    ]);
  });
});

describe("what the scene shows", () => {
  test("an idle floor shows no job", () => {
    const state = newGame(7);
    expect([activityOf(state, 0), describeScene(state)]).toEqual([
      {
        crew: [{ crew: "ana-petrov", action: null, progress: null }],
        trips: [],
        running: [],
        beds: [],
        building: [],
        botnets: [],
        rigs: 0,
      },
      "The floor plan.",
    ]);
  });

  test("a scavenging job is a trip as far along as its bar, between ticks too", () => {
    const state = newGame(7);
    apply(state, { kind: "assign", crew: "ana-petrov", action: "ewaste-dump" });
    const trip = {
      crew: "ana-petrov",
      action: "ewaste-dump",
      room: "freight-elevator",
    } as const;
    expect([activityOf(state, 0).trips, describeScene(state)]).toEqual([
      [{ ...trip, progress: null }],
      "The floor plan. Ana Petrov waits by the freight elevator.",
    ]);
    for (let i = 0; i < 5; i++) tick(state);
    // 5 ticks of Ana's 206 ms, then half a tick more, of a 3,000 ms bar
    expect([activityOf(state, 100).trips, describeScene(state)]).toEqual([
      [{ ...trip, progress: 1133 / 3000 }],
      "The floor plan. Ana Petrov is out at the e-waste dump.",
    ]);
  });

  test("cleaning shows only while it has e-waste, and a project shows being built or half built", () => {
    const state = newGame(7);
    state.crew.push("ines-duarte");
    state.rooms.bunks = 1;
    state.items = { chips: 30, water: 15 };
    state.xp.buildout = 279;
    apply(state, { kind: "assign", crew: "ana-petrov", action: "chips" });
    apply(state, { kind: "assign", crew: "ines-duarte", action: "generator-1" });
    tick(state);
    expect([
      activityOf(state, 0).running,
      activityOf(state, 0).building,
      describeScene(state),
    ]).toEqual([
      [],
      // one tick of Ines's 200 ms of a 15 minute project
      [{ room: "generator", progress: 200 / 900_000, active: true }],
      "The floor plan. Generator I is being built.",
    ]);
    state.items["e-waste"] = 2;
    apply(state, { kind: "unassign", crew: "ines-duarte" });
    tick(state);
    expect([
      activityOf(state, 0).running,
      activityOf(state, 0).building,
      describeScene(state),
    ]).toEqual([
      ["cleanroom"],
      [{ room: "generator", progress: 200 / 900_000, active: false }],
      "The floor plan. The cleanroom is running. Generator I is half built.",
    ]);
  });

  test("each department shows its own thing", () => {
    const activity = activityOf(busy(), 0);
    expect([
      activity.trips.map((trip) => [trip.room, Math.round((trip.progress ?? -1) * 1000)]),
      activity.running,
      activity.beds.map((b) => (b === null ? null : Math.round(b * 1000))),
      describeScene(busy()),
    ]).toEqual([
      [
        ["freight-elevator", 412],
        ["faraday-cage", 500],
      ],
      ["antenna", "desk"],
      [507, null],
      "The floor plan. Ana Petrov is out on a break-in. Ines Duarte is out lifting handsets. The antenna is sweeping. The dev desk is in use. 1 bed is growing.",
    ]);
  });
});

describe("the floor plan", () => {
  test("a new floor on a phone: every room has its place, and only the server closet is lit", () => {
    expect(floor(newGame(7), 51, 10)).toEqual([
      "┌─────────┬─────────┬─────────┬─────────┬─────────┐",
      "│Elevator │Closet   │Generator│Lockers  │Uplink   │",
      "│         │..:.:...:│         │         │         │",
      "├─────────┼─────────┼─────────┼─────────┼─────────┤",
      "│Cleanroom│Workbench│Dev desk │Antenna  │Rack room│",
      "│         │         │         │         │         │",
      "├─────────┼─────────┼─────────┼─────────┼─────────┤",
      "│Bunks    │Grow room│Cage     │Dead drop│/////////│",
      "│         │         │         │         │/////////│",
      "└─────────┴─────────┴─────────┴─────────┴─────────┘",
    ]);
  });

  test("a phone narrower than nine characters a room shortens the names to fit seven", () => {
    expect(floor(newGame(7), 44, 10)).toEqual([
      " ┌───────┬───────┬───────┬───────┬───────┐",
      " │Lift   │Closet │Gen    │Lockers│Uplink │",
      " │       │..:.:..│       │       │       │",
      " ├───────┼───────┼───────┼───────┼───────┤",
      " │Clean  │Bench  │Desk   │Antenna│Racks  │",
      " │       │       │       │       │       │",
      " ├───────┼───────┼───────┼───────┼───────┤",
      " │Bunks  │Grow   │Cage   │Drop   │///////│",
      " │       │       │       │       │///////│",
      " └───────┴───────┴───────┴───────┴───────┘",
    ]);
  });

  test("a screen too small for the plan stays empty", () => {
    expect(floor(newGame(7), 40, 10).join("")).toBe("");
  });

  test("held still, every job shows in its room: runners at the doors, the bed, the antenna, the desk", () => {
    expect(floor(busy(), 71, 21)).toEqual([
      "",
      "",
      "┌─────────────┬─────────────┬─────────────┬─────────────┬─────────────┐",
      "│Elevator I   │Closet I     │Generator    │Lockers      │Uplink       │",
      "│            >│..:.:...:::.:│             │             │             │",
      "│             │             │             │             │             │",
      "│             │             │             │             │             │",
      "├─────────────┼─────────────┼─────────────┼─────────────┼─────────────┤",
      "│Cleanroom I  │Workbench I  │Dev desk I   │Antenna I    │Rack room    │",
      "│             │             │> _          │)   )   )   )│             │",
      "│             │             │             │             │             │",
      "│             │             │             │             │             │",
      "├─────────────┼─────────────┼─────────────┼─────────────┼─────────────┤",
      "│Bunks III    │Grow room I  │Cage I       │Dead drop    │/////////////│",
      "│             │i _          │            >│             │/////////////│",
      "│             │             │             │             │/////////////│",
      "│             │             │             │             │/////////////│",
      "└─────────────┴─────────────┴─────────────┴─────────────┴─────────────┘",
      "",
      "",
      "",
    ]);
  });

  test("in motion a runner who is away leaves a dot at the door, and the desk types", () => {
    const lines = floor(busy(), 71, 21, 1000);
    expect([lines[4], lines[9], lines[14]]).toEqual([
      "│            ·│::.:.:::.:..:│             │             │             │",
      "│             │             │> make_      │)   )   )   )│             │",
      "│             │i _          │            ·│             │/////////////│",
    ]);
  });

  test("a project is a bar in its room, and whoever is idle sleeps in the bunks", () => {
    const state = newGame(7);
    state.crew.push("ines-duarte");
    state.rooms.bunks = 1;
    state.items = { chips: 30, water: 15 };
    state.xp.buildout = 279;
    apply(state, { kind: "assign", crew: "ines-duarte", action: "generator-1" });
    // half of the 15 minutes
    for (let i = 0; i < 2250; i++) tick(state);
    expect(floor(state, 51, 10).slice(1, 9)).toEqual([
      "│Elevator │Closet   │Generator│Lockers  │Uplink   │",
      "│         │..:.:...:│[####...]│         │         │",
      "├─────────┼─────────┼─────────┼─────────┼─────────┤",
      "│Cleanroom│Workbench│Dev desk │Antenna  │Rack room│",
      "│         │         │         │         │         │",
      "├─────────┼─────────┼─────────┼─────────┼─────────┤",
      "│Bunks    │Grow room│Cage     │Dead drop│/////////│",
      "│z        │         │         │         │/////////│",
    ]);
  });

  test("with lines to spare the crew's jobs are listed under the plan, as bars unless held still", () => {
    expect(floor(busy(), 71, 24)[19]).toBe("ana     Office park          working");
    expect(floor(busy(), 71, 24, 0).slice(17)).toEqual([
      "",
      "$ ps",
      "ana     Office park          [###.....]",
      "ines    Handsets             [####....]",
      "tomas   Scan the block       [###.....]",
      "carla   dump-m4p.kml         [........]",
      "",
    ]);
  });
});

describe("the uplink and the rack room", () => {
  test("show the bots at home and the rigs built, then the botnet as a packet on its way out", () => {
    const state = net();
    expect(floor(state, 51, 10).filter((_, row) => row === 2 || row === 5)).toEqual([
      "│         │..:.:...:│         │         │oo       │",
      "│         │         │         │         │###      │",
    ]);
    apply(state, { kind: "launch", botnet: 0, op: "garrison", node: GRID_2 });
    expect([floor(state, 51, 10)[2], describeScene(state)]).toEqual([
      "│         │..:.:...:│         │         │    >    │",
      "The floor plan. A botnet is on its way to Grid 2.",
    ]);
  });
});

describe("the botnet scene", () => {
  test("at home it lists the bots, each with its firewall and uptime, and what is held for them", () => {
    const state = net();
    expect([ops(state, 60, 8), describeOps(state, 0)]).toEqual([
      [
        "$ botnet 1 --status",
        "home, ready",
        "",
        "board    (====) [######]",
        "board    (====) [######]",
        "",
        "patch under 40%  3 patches, 6 burners",
        "",
      ],
      "Botnet 1: home, ready. Bot 1, a board: 100% uptime. Bot 2, a board: 100% uptime.",
    ]);
  });

  test("on the way it is a packet on the route, hop by hop, with the time left", () => {
    const state = net();
    apply(state, { kind: "launch", botnet: 0, op: "garrison", node: GRID_2 });
    for (let i = 0; i < 20; i++) tick(state);
    expect(ops(state, 60, 8).slice(1, 5)).toEqual([
      "out to Grid 2, 6.0 s",
      "",
      "@────────────>──x───────────────x",
      "Home            Block 1         Grid 2",
    ]);
  });

  test("in a fight both lines face each other, and a hostile without a firewall has no bar for one", () => {
    const state = net();
    apply(state, { kind: "launch", botnet: 0, op: "garrison", node: GRID_2 });
    for (let i = 0; i < 80; i++) tick(state);
    expect([ops(state, 60, 5), ops(state, 44, 5).slice(3), describeOps(state, 0)]).toEqual([
      [
        "$ botnet 1 --status",
        "at Grid 2's garrison, wave 1 of 3",
        "",
        "board    (=...) [######]            [####..]        dealer",
        "board    (====) [######]            [######]        dealer",
      ],
      ["board    [######]          [####..] dealer", "board    [######]          [######] dealer"],
      "Botnet 1: at Grid 2's garrison, wave 1 of 3. Bot 1, a board: 100% uptime. Bot 2, a board: 100% uptime. Against dealer, dealer.",
    ]);
  });

  test("in motion each side's packets cross the lane, and a bot knocked offline is said to be", () => {
    const state = net();
    apply(state, { kind: "launch", botnet: 0, op: "garrison", node: GRID_2 });
    for (let i = 0; i < 80; i++) tick(state);
    expect(ops(state, 60, 5, 1000).slice(3)).toEqual([
      "board    (=...) [######]  <      >  [####..]        dealer",
      "board    (====) [######]  >    <    [######]        dealer",
    ]);
    for (let i = 0; i < 400; i++) tick(state);
    expect([ops(state, 60, 5).slice(3), describeOps(state, 0)]).toEqual([
      [
        "board    (....) [......]            [#.....] (=...) jammer",
        "board    (=...) [####..]            [######]        enforcer",
      ],
      "Botnet 1: at Grid 2's garrison, wave 2 of 3. Bot 1, a board: offline. Bot 2, a board: 70% uptime. Against jammer, enforcer.",
    ]);
  });
});

describe("the node map", () => {
  test("a new game shows home and the links into the fog", () => {
    expect(map(newGame(7), 0)).toEqual([
      "",
      "                             ┌┄┄?",
      "                             ┆",
      "                             ┆",
      "                             ┆",
      "                             ┆",
      "                             ┆",
      "                             ├┄┄┄┄?",
      "                 [@]Home ┄┄┄┄┤",
      "                             ├┄┄?",
      "                             ┆",
      "                             ┆",
      "                             ┆",
      "                             └┄┄┄┄?",
    ]);
  });

  test("each holder has its mark, links join as wires, and the selection is bracketed", () => {
    const state = newGame(7);
    state.revealed = [0, 1, 2, 3, 4] as NodeId[];
    state.cells = [{ node: 2 as NodeId, spec: null, addons: [], stored: 0 }];
    expect(map(state, 2)).toEqual([
      "",
      "",
      "                                    ┌┄?",
      "                                    ┆",
      "                      ┌─ x Block 1 ┄┼┄┄┄┄?",
      "                      │             ┆",
      "                      │             ├┄?",
      "           @ Home ────┼──[@]Block 2 ┤",
      "                      ├─ o Block 3 ┄┼┄┄?",
      "                      │             ┆",
      "                      └── o Block 4 ┼┄?",
      "                                    ┆",
      "                                    └┄┄┄?",
      "",
    ]);
  });

  test("in motion the selection's brackets blink off every other half second", () => {
    const state = newGame(7);
    expect([map(state, 0, 0)[8], map(state, 0, 500)[8]]).toEqual([
      "                 [@]Home ┄┄┄┄┤",
      "                  @ Home ┄┄┄┄┤",
    ]);
  });
});
