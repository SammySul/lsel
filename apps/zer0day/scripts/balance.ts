// Plays a game headless for some days and prints when each milestone of the pacing target was reached: `bun run balance [days] [seed]`.

import { simulate } from "../src/sim/simulator.ts";

const days = Number(process.argv[2] ?? 1);
const seed = Number(process.argv[3] ?? 7);
const { ms, state } = simulate(seed, days * 24 * 60 * 60 * 1000);
const clock = (t: number) => {
  const minutes = Math.round(t / 60_000);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
};
for (const [milestone, t] of Object.entries(ms).sort((a, b) => a[1] - b[1])) {
  console.log(`${clock(t).padStart(6)}  ${milestone}`);
}
console.log(
  `after ${days} days: ${state.crew.length} crew, ${state.cells.length} cells, rooms ${JSON.stringify(state.rooms)}`,
);
