// Events from the street: gangs, rogue bots, strays and the crew.

import { crew, items, raid, type Story, standing } from "./story.ts";

export const STREET_STORIES = {
  toll: {
    title: "Toll",
    text: "A gang wants payment for a link.",
    choices: [
      { label: "Pay", outcomes: [items("coin", -150)] },
      { label: "Refuse", outcomes: [raid] },
    ],
  },
  "stray-signal": {
    title: "Stray signal",
    text: "A bot that went quiet in the crash is transmitting again.",
    choices: [
      { label: "Strip it", outcomes: [items("parts", 20), items("chips", 20)] },
      { label: "Report it to the Bureau", outcomes: [standing("bureau", 5)] },
      { label: "Report it to the Archivists", outcomes: [standing("archivists", 5)] },
    ],
  },
  pickpocket: {
    title: "Pickpocket",
    text: "A man was caught lifting on your stairs with a phone in every pocket.",
    choices: [
      { label: "Take him on", outcomes: [crew("olu-bright")] },
      { label: "Keep the phones", outcomes: [items("handsets", 25)] },
      { label: "Let him go", outcomes: [] },
    ],
  },
  "dump-sleeper": {
    title: "Dump sleeper",
    text: "Someone has been sleeping in the e-waste pile out back. She sorts it better than you do.",
    choices: [
      { label: "Take her on", outcomes: [crew("pat-hollis")] },
      { label: "Move her on", outcomes: [] },
    ],
  },
  "back-of-a-van": {
    title: "Back of a van",
    text: "A gang is selling boards out of a van, cheap.",
    choices: [
      { label: "Buy 2", outcomes: [items("coin", -250), items("board", 2)] },
      { label: "Rob the van", outcomes: [items("board", 3), raid] },
      { label: "Walk on", outcomes: [] },
    ],
  },
  lookout: {
    title: "Lookout",
    text: "A gang lookout has been watching the floor from across the street.",
    choices: [
      { label: "Pay him off", outcomes: [items("coin", -120)] },
      { label: "Chase him off", outcomes: [raid] },
    ],
  },
  "cable-rats": {
    title: "Cable rats",
    text: "Rogue maintenance bots are chewing through the cables in the basement.",
    choices: [
      {
        label: "Flood them",
        outcomes: [items("ping-flood", -2), items("parts", 30), items("fiber", 2)],
      },
      { label: "Seal the basement", outcomes: [] },
    ],
  },
  "black-rain": {
    title: "Black rain",
    text: "It rained black all night and the gutters are full.",
    choices: [
      { label: "Collect it", outcomes: [items("runoff", 60)] },
      { label: "Shut the vents", outcomes: [] },
    ],
  },
  heat: {
    title: "Heat",
    text: "The floor hit 41 degrees and the rack smells hot.",
    choices: [
      { label: "Buy water", outcomes: [items("coin", -100), items("water", 40)] },
      { label: "Strip the old AC units", outcomes: [items("parts", 20), items("e-waste", 30)] },
      { label: "Sweat it out", outcomes: [] },
    ],
  },
  "freight-elevator": {
    title: "Freight elevator",
    text: "The freight elevator ran on its own at 3 a.m. and stopped on your floor.",
    choices: [
      { label: "Search it", outcomes: [items("drives", 1), items("e-waste", 20)] },
      { label: "Wire it shut", outcomes: [items("parts", -10)] },
      { label: "Leave it", outcomes: [] },
    ],
  },
  "server-closet": {
    title: "Server closet",
    text: "Behind a false wall on the floor: a server closet nobody wiped.",
    choices: [
      { label: "Pull the drives", outcomes: [items("drives", 2)] },
      {
        label: "Sell the spot to the Archivists",
        outcomes: [items("coin", 150), standing("archivists", 4)],
      },
    ],
  },
  neighbor: {
    title: "Neighbor",
    text: "The woman downstairs wants to borrow a burner to call her son.",
    choices: [
      { label: "Lend one", outcomes: [items("burner", -1), standing("commons", 2)] },
      { label: "Sell one", outcomes: [items("burner", -1), items("coin", 60)] },
      { label: "Say no", outcomes: [] },
    ],
  },
  "spare-hands": {
    title: "Spare hands",
    text: "Two Commons kids want a week of work, paid in meals.",
    choices: [
      {
        label: "Hire them",
        outcomes: [items("meal", -20), items("e-waste", 60), standing("commons", 3)],
      },
      { label: "Send them home", outcomes: [] },
    ],
  },
  "side-job": {
    title: "Side job",
    text: "One of the crew has been fixing phones for the block on the side.",
    choices: [
      { label: "Take a cut", outcomes: [items("coin", 120), standing("commons", -3)] },
      { label: "Let it go", outcomes: [standing("commons", 3)] },
    ],
  },
} as const satisfies Record<string, Story>;
