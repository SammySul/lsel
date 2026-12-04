import { describe, expect, test } from "bun:test";
import type { NodeId } from "../../sim/map.ts";
import { storedSettings } from "./settings.ts";
import { cueFor, SOUNDS } from "./sounds.ts";
import { buildSamples, SAMPLE_RATE, type Zzfx } from "./zzfx.ts";

/** Whole cycles in the samples, counted by sign changes. */
function cycles(samples: Float32Array): number {
  let crossings = 0;
  for (let i = 1; i < samples.length; i++) {
    if ((samples[i - 1] ?? 0) < 0 !== (samples[i] ?? 0) < 0) crossings++;
  }
  return Math.round(crossings / 2);
}

/** Where the sound's energy sits, in hertz: the spectrum's centroid, up to 8 kHz in 50 Hz bins. */
function centroid(samples: Float32Array): number {
  let weighted = 0;
  let total = 0;
  for (let hz = 50; hz < 8000; hz += 50) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < samples.length; i++) {
      const angle = (2 * Math.PI * hz * i) / SAMPLE_RATE;
      re += (samples[i] ?? 0) * Math.cos(angle);
      im += (samples[i] ?? 0) * Math.sin(angle);
    }
    weighted += hz * (re * re + im * im);
    total += re * re + im * im;
  }
  return Math.round(weighted / total);
}

/** The loudest sample, to three places: samples are 32-bit floats. */
const peak = (samples: Float32Array) =>
  Math.round(samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0) * 1000) / 1000;

describe("the synth", () => {
  const tone: Zzfx = { randomness: 0, frequency: 440, sustain: 1, release: 0 };

  test("a sound lasts its attack, sustain and release", () => {
    const samples = buildSamples({ randomness: 0, attack: 0.005, sustain: 0.03, release: 0.08 });
    expect([samples.length, SAMPLE_RATE]).toEqual([5071, 44100]);
  });

  test("a one-second 440 Hz sine has 440 cycles and peaks at its volume", () => {
    const samples = buildSamples({ ...tone, volume: 0.5 });
    expect([cycles(samples), peak(samples)]).toEqual([440, 0.5]);
  });

  test("randomness detunes by up to its share, and nothing else is random", () => {
    const sharp = buildSamples({ ...tone, randomness: 0.05 }, () => 1);
    const flat = buildSamples({ ...tone, randomness: 0.05 }, () => 0);
    expect([cycles(sharp), cycles(flat)]).toEqual([462, 418]);
    expect(buildSamples(tone, () => 1)).toEqual(buildSamples(tone, () => 0));
  });

  test("slide moves the pitch by 500 Hz a second", () => {
    const up = buildSamples({ ...tone, slide: 0.2 });
    const down = buildSamples({ ...tone, slide: -0.2 });
    expect([cycles(up), cycles(down)]).toEqual([490, 390]);
  });
});

describe("the game's sounds", () => {
  test("are short, and none peaks above its volume by more than a low-pass's ring", () => {
    const facts = Object.entries(SOUNDS).map(([name, { synth }]) => {
      const samples = buildSamples(synth);
      return [name, samples.length, peak(samples) <= (synth.volume ?? 1) * 1.1];
    });
    expect(facts).toEqual([
      ["assign", 4674, true],
      ["stop", 4674, true],
      ["waiting", 8290, true],
      ["scavenged", 1587, true],
      ["hauled", 1587, true],
      ["lifted", 1587, true],
      ["cooked", 1587, true],
      ["cleaned", 1587, true],
      ["made", 1367, true],
      ["sold", 4851, true],
      ["scanned", 14553, true],
      ["harvested", 4851, true],
      ["levelUp", 19404, true],
      ["mastery", 8820, true],
      ["built", 29988, true],
      ["ready", 22050, true],
      ["claimed", 33957, true],
      ["joined", 22050, true],
      ["beaten", 1367, true],
      ["lost", 27342, true],
      ["cleared", 33957, true],
    ]);
  });

  test("every sound stays low: nothing starts above 400 Hz", () => {
    const high = Object.entries(SOUNDS).filter(([, { synth }]) => (synth.frequency ?? 220) > 400);
    expect(high).toEqual([]);
  });

  test("a finished job's clack or click sits low, under a kilohertz, and none sounds the same", () => {
    const done = ["scavenged", "hauled", "lifted", "cooked", "cleaned", "made", "beaten"] as const;
    expect(done.map((name) => centroid(buildSamples(SOUNDS[name].synth)))).toEqual([
      741, 589, 765, 661, 710, 188, 140,
    ]);
  });

  test("assign rises and stop falls from the same note", () => {
    expect([
      cycles(buildSamples(SOUNDS.assign.synth)),
      cycles(buildSamples(SOUNDS.stop.synth)),
    ]).toEqual([33, 30]);
  });

  test("each event has its sound, and a finished project leaves it to the room's fanfare", () => {
    const crew = "ana-petrov";
    expect([
      cueFor({ kind: "job-started", crew, action: "ewaste-dump" }),
      cueFor({ kind: "job-stopped", crew }),
      cueFor({ kind: "job-waiting", crew, action: "chips" }),
      cueFor({ kind: "action-done", crew, action: "ewaste-dump" }),
      cueFor({ kind: "action-done", crew, action: "water" }),
      cueFor({ kind: "action-done", crew, action: "bunks-1" }),
      cueFor({ kind: "level-up", department: "scavenging", level: 2 }),
      cueFor({ kind: "mastery-step", action: "ewaste-dump", level: 10 }),
      cueFor({ kind: "room-built", room: "bunks", level: 1 }),
      cueFor({ kind: "crew-joined", crew: "ines-duarte" }),
      cueFor({ kind: "action-done", crew, action: "office-park" }),
      cueFor({ kind: "action-done", crew, action: "scan-block" }),
      cueFor({ kind: "action-done", crew, action: "badge-cloner" }),
      cueFor({ kind: "unlocked", unlock: "badge-cloner" }),
      cueFor({ kind: "planted", bed: 0, crop: "greens" }),
      cueFor({ kind: "harvested", bed: 0, crop: "greens" }),
    ]).toEqual([
      "assign",
      "stop",
      "waiting",
      "scavenged",
      "cleaned",
      null,
      "levelUp",
      "mastery",
      "built",
      "joined",
      "hauled",
      "scanned",
      null,
      "ready",
      "assign",
      "harvested",
    ]);
  });

  test("a botnet is heard leaving, winning a group, losing a bot and losing the op; coming home is quiet", () => {
    const node = 2 as NodeId;
    expect([
      cueFor({ kind: "botnet-changed", botnet: 0 }),
      cueFor({ kind: "botnet-launched", botnet: 0, node }),
      cueFor({ kind: "botnet-recalled", botnet: 0 }),
      cueFor({ kind: "group-beaten", botnet: 0, node }),
      cueFor({ kind: "bot-offline", botnet: 0, bot: 0 }),
      cueFor({ kind: "op-lost", botnet: 0, node }),
      cueFor({ kind: "vault-cleared", vault: "pawn-shop" }),
      cueFor({ kind: "vault-cleared", vault: "root" }),
      cueFor({ kind: "skill-up", skill: "command", level: 2 }),
      cueFor({ kind: "botnet-home", botnet: 0 }),
    ]).toEqual([
      "assign",
      "assign",
      "stop",
      "beaten",
      "waiting",
      "lost",
      "cleared",
      "claimed",
      "levelUp",
      null,
    ]);
  });
});

describe("stored sound settings", () => {
  const defaults = { muted: false, effects: 0.6, ambience: 0.4 };
  const read = (stored: string | null) =>
    storedSettings({ getItem: () => stored, setItem: () => {} }).value;

  test("a device with nothing stored gets quiet effects and ambience", () => {
    expect(read(null)).toEqual(defaults);
  });

  test("what was stored is kept", () => {
    expect(read('{"muted":true,"effects":0.1,"ambience":0}')).toEqual({
      muted: true,
      effects: 0.1,
      ambience: 0,
    });
  });

  test("anything unreadable falls back to the defaults", () => {
    expect([
      read("not json"),
      read('{"muted":"yes","effects":0.5,"ambience":0.5}'),
      read('{"muted":false,"effects":7,"ambience":0.5}'),
    ]).toEqual([defaults, defaults, defaults]);
  });
});
