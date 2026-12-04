// The floor's background: a server room's fans, the mains hum under them, and a drive seeking now and then.

import { SAMPLE_RATE } from "./zzfx.ts";

const FAN_S = 4;
const BLEND_S = 0.25;
// prime against the fans' loop, so the two never line up into an audible bar
const DRIVE_S = 37;
// US mains, and its next two harmonics, each quieter
const HUM: readonly (readonly [hz: number, level: number])[] = [
  [60, 0.02],
  [120, 0.012],
  [180, 0.005],
];

/** Brown noise that loops without a seam: its start is cross-faded with what would have followed its end. */
function noiseLoop(ctx: AudioContext): AudioBuffer {
  const length = FAN_S * SAMPLE_RATE;
  const blend = BLEND_S * SAMPLE_RATE;
  const raw = new Float32Array(length + blend);
  let last = 0;
  for (let i = 0; i < raw.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    raw[i] = last * 3.5;
  }
  const buffer = ctx.createBuffer(1, length, SAMPLE_RATE);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const head = raw[i] ?? 0;
    const mix = i / blend;
    data[i] = i < blend ? head * mix + (raw[length + i] ?? 0) * (1 - mix) : head;
  }
  return buffer;
}

/** A long stretch of silence with a few seeks in it: two to four ticks a few milliseconds apart. */
function driveLoop(ctx: AudioContext): AudioBuffer {
  const length = DRIVE_S * SAMPLE_RATE;
  const buffer = ctx.createBuffer(1, length, SAMPLE_RATE);
  const data = buffer.getChannelData(0);
  const tick = 0.004 * SAMPLE_RATE;
  for (let seek = 0; seek < 4; seek++) {
    let at = Math.floor(((seek + Math.random() * 0.6) / 4) * (length - SAMPLE_RATE));
    for (let ticks = 2 + Math.floor(Math.random() * 3); ticks > 0; ticks--) {
      for (let i = 0; i < tick; i++) data[at + i] = (Math.random() * 2 - 1) * (1 - i / tick) ** 2;
      at += Math.floor((0.02 + Math.random() * 0.06) * SAMPLE_RATE);
    }
  }
  return buffer;
}

/** A slow sine that moves `target` up and down by `depth`. */
function drift(ctx: AudioContext, hz: number, depth: number, target: AudioParam): OscillatorNode {
  const lfo = ctx.createOscillator();
  const amount = ctx.createGain();
  lfo.frequency.value = hz;
  amount.gain.value = depth;
  lfo.connect(amount).connect(target);
  lfo.start();
  return lfo;
}

/** A looping source through a filter and a gain into `out`. */
function bed(
  ctx: AudioContext,
  out: AudioNode,
  buffer: AudioBuffer,
  type: BiquadFilterType,
  hz: number,
  level: number,
): { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode } {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = hz;
  filter.Q.value = 0.5;
  const gain = ctx.createGain();
  gain.gain.value = level;
  source.connect(filter).connect(gain).connect(out);
  source.start();
  return { source, filter, gain };
}

/** The floor's quiet bed: no notes, only machines. It rests while the context is suspended. */
export function startAmbience(ctx: AudioContext, out: AudioNode): { stop(): void } {
  const fans = bed(ctx, out, noiseLoop(ctx), "lowpass", 420, 0.6);
  const drive = bed(ctx, out, driveLoop(ctx), "lowpass", 2500, 0.1);
  const hum = HUM.map(([hz, level]) => {
    const tone = ctx.createOscillator();
    tone.frequency.value = hz;
    const gain = ctx.createGain();
    gain.gain.value = level;
    tone.connect(gain).connect(out);
    tone.start();
    return tone;
  });
  // two periods that share no multiple, so the fans never audibly repeat
  const drifts = [
    drift(ctx, 0.05, 60, fans.filter.frequency),
    drift(ctx, 0.023, 0.1, fans.gain.gain),
  ];

  return {
    stop() {
      for (const source of [fans.source, drive.source, ...hum, ...drifts]) source.stop();
    },
  };
}
