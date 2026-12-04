// The help panel's lines, with numbers read from the rules.

import { percent } from "@sammysul/lsel";
import { CHARTERS, RIVAL_SHARE } from "../../content/factions.ts";
import { BOT_LEVELS, STRONG, WEAK } from "../../content/ops.ts";
import { LOCKER_SIZES } from "../../content/rooms.ts";
import { MASTERY_STEPS, POOL_CHECKPOINTS, POOL_SHARE } from "../../sim/mastery.ts";

const list = (words: readonly string[]) =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;

/** How the game works, a line per idea, for the help panel; the numbers come from the rules themselves. */
export const GUIDE: readonly (readonly [string, string])[] = [
  [
    "Jobs",
    "Assign a crew member to a job and it runs on its own, while you are away too. One job each.",
  ],
  [
    "Waiting",
    "A job short of its inputs waits, and starts again by itself once they arrive. So does one whose output has no space.",
  ],
  [
    "Lockers",
    `The floor keeps ${LOCKER_SIZES[0]} of each item, more with each Lockers level. Jobs, beds and cells stop making what is full until you use some. Coin has no limit.`,
  ],
  ["Levels", "Every finished job gives its department xp. Levels open new jobs."],
  [
    "Mastery",
    `Each job has its own mastery, raised by doing it. At ${list(
      MASTERY_STEPS.map((step) => String(step.level)),
    )} it gives a bigger chance of a double, a kept input or double coin, by department.`,
  ],
  [
    "Pool",
    `${percent(POOL_SHARE)} of mastery xp also fills the department's pool. At ${list(
      POOL_CHECKPOINTS.map((checkpoint) => percent(checkpoint.share)),
    )} full the whole department gets faster or luckier, and pressing p spends it on one job's mastery.`,
  ],
  [
    "Rooms",
    "Build-out builds and raises the floor's rooms. Each opens or improves something, and none goes above the Server closet's level.",
  ],
  [
    "Map",
    "Recon traces links to new nodes. An implant from Build-out takes an unclaimed one, and the faction markets you find open Fencing runs.",
  ],
  [
    "Cells",
    "Every node you claim gets one. It works with nobody assigned: pick what it does, and install kits from Build-out.",
  ],
  [
    "Botnets",
    "The Uplink runs one. Boards from Build-out become its bots, and Hardware makes their payloads, defenses and patches. Sent to a node it fights on its own, while you are away too, and each hop out burns a burner.",
  ],
  [
    "Fights",
    `Floods beat firewalls, exploits beat hardening and lures beat stealth, each hitting ${percent(STRONG - 1)} harder; against the next in that order each hits ${percent(1 - WEAK)} softer. A hit takes the firewall first, which comes back, then uptime, which only a patch or the trip home gives back.`,
  ],
  [
    "Ops",
    `A sweep pays loot group after group until you call it home. A garrison beaten makes a gang's node yours. A vault's first clear pays a piece found nowhere else. Command levels ${list(
      BOT_LEVELS.map(String),
    )} each add a bot.`,
  ],
  [
    "Factions",
    `Standing with each faction runs from −100 to 100. Its market's prices follow your rank, and a gain with it costs its rival ${percent(RIVAL_SHARE)} as much. At Trusted it lets you hire crew; at Allied it gives its capstone, and ${CHARTERS} charters make it a protectorate that pays you.`,
  ],
  [
    "War",
    "A botnet sent at a faction's node starts a war: its market closes and it raids you. Tribute buys peace; taking all its nodes ends it.",
  ],
  [
    "Raids",
    "In open play, gangs, rogue bots and factions at war raid your cells next to them. A raided cell gives half until a botnet repels it; a tripwire turns half the raids away by itself.",
  ],
  [
    "Inbox",
    "Something comes up every 2 to 4 hours the game is open. Every choice says what it does before you take it.",
  ],
];
