// Plays a game headless for some days and prints when each milestone of the pacing target was reached: `bun run balance [days] [seed] [daily]`.

import { LEVELS } from "../src/sim/levels.ts";
import { simulate } from "../src/sim/simulator.ts";
import type { GameState } from "../src/sim/state.ts";

const days = Number(process.argv[2] ?? 1);
const seed = Number(process.argv[3] ?? 7);
const levels = (xp: Partial<Record<string, number>>) =>
  Object.entries(xp)
    .map(([name, n]) => `${name} ${LEVELS.levelOf(n ?? 0)}`)
    .join(", ");
const botnets = (state: GameState) =>
  state.botnets.map((net) => net.bots.map((bot) => bot.rig).join(" ")).join(" | ");
// a third argument prints a line a day: where the game stands
const daily =
  process.argv[4] === undefined
    ? undefined
    : (state: GameState, day: number) =>
        console.log(
          `day ${day}: ${levels(state.xp)}; ${levels(state.ops)}; ${botnets(state)}; vaults ${state.vaults.length}, cells ${state.cells.length}`,
        );
const started = performance.now();
const { ms, state } = simulate(seed, days * 24 * 60 * 60 * 1000, daily);
const took = performance.now() - started;
const clock = (t: number) => {
  const minutes = Math.round(t / 60_000);
  const hours = Math.floor(minutes / 60);
  const time = `${hours % 24}:${String(minutes % 60).padStart(2, "0")}`;
  return hours >= 24 ? `day ${Math.floor(hours / 24) + 1} ${time}` : time;
};
for (const [milestone, t] of Object.entries(ms).sort((a, b) => a[1] - b[1])) {
  console.log(`${clock(t).padStart(12)}  ${milestone}`);
}
console.log(
  `after ${days} days: ${state.crew.length} crew, ${state.cells.length} cells, rooms ${JSON.stringify(state.rooms)}`,
);
console.log(`botnets ${botnets(state)}`);
console.log(`levels ${levels(state.xp)}; ops ${levels(state.ops)}`);
console.log(
  `vaults ${state.vaults.join(", ")}; standing ${JSON.stringify(state.standing)}; wars ${state.wars.join(", ")}`,
);
console.log(`${Math.round(took / days)} ms per simulated day`);
