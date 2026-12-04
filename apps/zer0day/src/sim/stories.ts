// The inbox: written events arrive in open play, and each choice does what it says.

import type { Stack } from "../content/items.ts";
import {
  type Choice,
  INBOX_SIZE,
  STORIES,
  STORY_EVERY_MS,
  STORY_IDS,
  type StoryId,
} from "../content/stories.ts";
import type { GameEvent } from "./events.ts";
import { gainStanding } from "./factions.ts";
import { startRaid } from "./raids.ts";
import { random } from "./roll.ts";
import { conquered, met, missing } from "./rules.ts";
import type { GameState, Snapshot } from "./state.ts";
import { pay, store } from "./stock.ts";
import { TICK_MS } from "./time.ts";

/** What a choice takes: its negative amounts. */
export const choiceCost = (choice: Choice): Stack[] =>
  choice.outcomes.flatMap((o) =>
    o.kind === "items" && o.amount < 0 ? [{ item: o.item, amount: -o.amount }] : [],
  );

export const affordable = (state: Snapshot, choice: Choice) =>
  missing(state, choiceCost(choice)).length === 0;

/** Whether an event can arrive: every faction it names is met and stands, and whoever it offers isn't on the floor. */
export function storyOpen(state: Snapshot, id: StoryId): boolean {
  return STORIES[id].choices.every((choice) =>
    choice.outcomes.every((o) => {
      if (o.kind === "standing") return met(state, o.faction) && !conquered(state, o.faction);
      if (o.kind === "crew") return !state.crew.includes(o.crew);
      return true;
    }),
  );
}

/** The next event: one not seen yet if any can arrive, else any not in the inbox. */
function nextStory(state: GameState): StoryId | undefined {
  const open = STORY_IDS.filter((id) => storyOpen(state, id) && !state.inbox.includes(id));
  const fresh = open.filter((id) => !state.seen.includes(id));
  const among = fresh.length > 0 ? fresh : open;
  return among[Math.floor(random(state) * among.length)];
}

/** Events arrive only in open play, every 2 to 4 hours, while the inbox has room. */
export function advanceStories(state: GameState, events: GameEvent[], live: boolean): void {
  if (!live || state.inbox.length >= INBOX_SIZE) return;
  state.storyMs -= TICK_MS;
  if (state.storyMs > 0) return;
  const [min, max] = STORY_EVERY_MS;
  state.storyMs = min + random(state) * (max - min);
  const story = nextStory(state);
  if (story === undefined) return;
  state.inbox.push(story);
  if (!state.seen.includes(story)) state.seen.push(story);
  events.push({ kind: "story-arrived", story });
}

/** Takes a choice of an event in the inbox: pays what it costs, then does the rest. */
export function choose(
  state: GameState,
  story: StoryId,
  index: number,
  events: GameEvent[],
): boolean {
  const choice = STORIES[story].choices[index];
  if (choice === undefined || !state.inbox.includes(story)) return false;
  if (!pay(state, choiceCost(choice))) return false;
  state.inbox = state.inbox.filter((id) => id !== story);
  for (const outcome of choice.outcomes) {
    switch (outcome.kind) {
      case "standing":
        gainStanding(state, outcome.faction, outcome.amount, events);
        break;
      case "items":
        if (outcome.amount > 0) store(state, outcome.item, outcome.amount);
        break;
      case "crew":
        if (!state.crew.includes(outcome.crew)) {
          state.crew.push(outcome.crew);
          events.push({ kind: "crew-joined", crew: outcome.crew });
        }
        break;
      case "raid":
        startRaid(state, events);
        break;
      default: {
        const _exhaustive: never = outcome;
      }
    }
  }
  events.push({ kind: "story-done", story });
  return true;
}
