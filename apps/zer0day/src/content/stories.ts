// Every written event that can arrive in the inbox, and how often they come.

import { FACTION_STORIES } from "./stories/factions.ts";
import type { Story } from "./stories/story.ts";
import { STREET_STORIES } from "./stories/streets.ts";
import { idsOf } from "./table.ts";

export type { Choice, Outcome, Story } from "./stories/story.ts";

const table = { ...FACTION_STORIES, ...STREET_STORIES } as const satisfies Record<string, Story>;

export type StoryId = keyof typeof table;
export const STORIES: Readonly<Record<StoryId, Story>> = table;
export const STORY_IDS = idsOf(table);

/** Events arrive every 2 to 4 hours of open play, into an inbox of five. */
export const STORY_EVERY_MS: readonly [number, number] = [2 * 60 * 60 * 1000, 4 * 60 * 60 * 1000];
export const INBOX_SIZE = 5;
