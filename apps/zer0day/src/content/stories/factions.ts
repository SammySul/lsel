// Events that come from the four factions.

import { crew, items, raid, type Story, standing } from "./story.ts";

export const FACTION_STORIES = {
  outage: {
    title: "Outage",
    text: "A Conglomerate relay near you has lost power.",
    choices: [
      { label: "Bring it back up", outcomes: [standing("conglomerate", 6), items("parts", -10)] },
      {
        label: "Strip it",
        outcomes: [items("chips", 30), items("parts", 15), standing("conglomerate", -10)],
      },
      { label: "Leave it", outcomes: [] },
    ],
  },
  asylum: {
    title: "Asylum",
    text: "A Bureau analyst asks to stay.",
    choices: [
      { label: "Take her in", outcomes: [crew("jun-sato"), standing("bureau", -8)] },
      { label: "Send her back", outcomes: [standing("bureau", 5)] },
    ],
  },
  "short-harvest": {
    title: "Short harvest",
    text: "The Commons is low on food.",
    choices: [
      { label: "Send 50 meals", outcomes: [items("meal", -50), standing("commons", 8)] },
      {
        label: "Sell them at double",
        outcomes: [
          items("meal", -50),
          items("coin", 750),
          standing("commons", -4),
          standing("conglomerate", 2),
        ],
      },
      { label: "Decline", outcomes: [] },
    ],
  },
  "reading-room": {
    title: "Reading room",
    text: "The Archivists want to copy your scan logs.",
    choices: [
      { label: "Share", outcomes: [items("data", -100), standing("archivists", 6)] },
      {
        label: "Sell",
        outcomes: [items("data", -100), items("coin", 300), standing("archivists", 2)],
      },
      { label: "Refuse", outcomes: [standing("bureau", 2)] },
    ],
  },
  "mesh-node": {
    title: "Mesh node",
    text: "A Commons crew wants to hang a mesh node off your window.",
    choices: [
      { label: "Let them", outcomes: [standing("commons", 5)] },
      { label: "Charge rent", outcomes: [items("coin", 120), standing("commons", -3)] },
      { label: "Refuse", outcomes: [] },
    ],
  },
  "water-share": {
    title: "Water share",
    text: "The pump on the next block failed. The Commons asks for water.",
    choices: [
      { label: "Send 40 water", outcomes: [items("water", -40), standing("commons", 6)] },
      {
        label: "Sell it",
        outcomes: [items("water", -40), items("coin", 200), standing("commons", -2)],
      },
      { label: "Decline", outcomes: [] },
    ],
  },
  "swap-meet": {
    title: "Swap meet",
    text: "The Commons is holding a swap meet in the parking garage.",
    choices: [
      {
        label: "Trade handsets",
        outcomes: [items("handsets", -20), items("parts", 25), standing("commons", 2)],
      },
      { label: "Donate chips", outcomes: [items("chips", -15), standing("commons", 4)] },
      { label: "Stay in", outcomes: [] },
    ],
  },
  "sick-bay": {
    title: "Sick bay",
    text: "A Commons clinic needs a board to keep its fridge running.",
    choices: [
      { label: "Give a board", outcomes: [items("board", -1), standing("commons", 7)] },
      { label: "Sell them one", outcomes: [items("board", -1), items("coin", 150)] },
      { label: "Say no", outcomes: [] },
    ],
  },
  "missing-persons": {
    title: "Missing persons",
    text: "The Commons wants old address records to find people lost in the crash. The Archivists have them.",
    choices: [
      {
        label: "Buy a copy",
        outcomes: [items("coin", -200), standing("commons", 6), standing("archivists", 2)],
      },
      {
        label: "Copy them without asking",
        outcomes: [standing("commons", 5), standing("archivists", -6)],
      },
      { label: "Leave it", outcomes: [] },
    ],
  },
  eviction: {
    title: "Eviction",
    text: "The Conglomerate is clearing a Commons squat two floors down. They want your copy of the floor plans.",
    choices: [
      {
        label: "Sell them",
        outcomes: [items("coin", 250), standing("conglomerate", 6), standing("commons", -8)],
      },
      {
        label: "Warn the squat",
        outcomes: [standing("commons", 6), standing("conglomerate", -5)],
      },
      { label: "Stay out of it", outcomes: [] },
    ],
  },
  "late-shipment": {
    title: "Late shipment",
    text: "A Conglomerate courier needs 30 chips by tonight to keep a contract.",
    choices: [
      {
        label: "Sell them",
        outcomes: [items("chips", -30), items("coin", 300), standing("conglomerate", 4)],
      },
      {
        label: "Sell at double",
        outcomes: [items("chips", -30), items("coin", 600), standing("conglomerate", -4)],
      },
      { label: "Pass", outcomes: [] },
    ],
  },
  "debt-collector": {
    title: "Debt collector",
    text: "A Conglomerate collector says the last tenant on your floor owed them. They want it from you.",
    choices: [
      { label: "Pay", outcomes: [items("coin", -400), standing("conglomerate", 5)] },
      { label: "Refuse", outcomes: [standing("conglomerate", -6)] },
      {
        label: "Call the Commons",
        outcomes: [standing("commons", 3), standing("conglomerate", -8)],
      },
    ],
  },
  "meter-reader": {
    title: "Meter reader",
    text: "A Conglomerate tech found your tap on the grid.",
    choices: [
      { label: "Pay the fine", outcomes: [items("coin", -250), standing("conglomerate", 4)] },
      { label: "Pay him off", outcomes: [items("coin", -100)] },
      { label: "Run him off", outcomes: [standing("conglomerate", -8)] },
    ],
  },
  recall: {
    title: "Recall",
    text: "The Conglomerate is buying back a line of handsets that catch fire.",
    choices: [
      {
        label: "Sell yours back",
        outcomes: [items("handsets", -40), items("coin", 280), standing("conglomerate", 3)],
      },
      {
        label: "Give them to the Commons",
        outcomes: [items("handsets", -40), standing("commons", 5), standing("conglomerate", -2)],
      },
      { label: "Keep them", outcomes: [] },
    ],
  },
  "price-war": {
    title: "Price war",
    text: "A Conglomerate buyer wants you to stop selling greens at the Commons market.",
    choices: [
      { label: "Agree", outcomes: [standing("conglomerate", 6), standing("commons", -6)] },
      { label: "Refuse", outcomes: [standing("commons", 4), standing("conglomerate", -4)] },
    ],
  },
  "clean-room": {
    title: "Clean room",
    text: "A Conglomerate fab wants back the boards that walked out of it. No questions asked.",
    choices: [
      { label: "Return them", outcomes: [items("board", -2), standing("conglomerate", 8)] },
      {
        label: "Sell them back",
        outcomes: [items("board", -2), items("coin", 500), standing("conglomerate", 2)],
      },
      { label: "Keep them", outcomes: [standing("conglomerate", -3)] },
    ],
  },
  bounty: {
    title: "Bounty",
    text: "The Bureau has a bounty on a gang lieutenant who drinks two blocks over.",
    choices: [
      { label: "Turn him in", outcomes: [items("coin", 200), standing("bureau", 6), raid] },
      { label: "Warn him", outcomes: [items("coin", 100), standing("bureau", -5)] },
      { label: "Ignore it", outcomes: [] },
    ],
  },
  checkpoint: {
    title: "Checkpoint",
    text: "The Bureau has a checkpoint at the end of your street. The officer asks who on the block is worth a look.",
    choices: [
      { label: "Name a neighbor", outcomes: [standing("bureau", 5), standing("commons", -6)] },
      { label: "Name nobody", outcomes: [] },
    ],
  },
  "show-of-force": {
    title: "Show of force",
    text: "A Bureau captain wants a gang relay flooded where the street can see it.",
    choices: [
      {
        label: "Send 3 ping floods",
        outcomes: [items("ping-flood", -3), standing("bureau", 7), raid],
      },
      { label: "Decline", outcomes: [standing("bureau", -2)] },
    ],
  },
  surplus: {
    title: "Surplus",
    text: "A Bureau quartermaster is selling old lockdowns out the back door.",
    choices: [
      { label: "Buy 2", outcomes: [items("coin", -300), items("lockdown", 2)] },
      { label: "Report him", outcomes: [items("coin", 100), standing("bureau", 4)] },
      { label: "Pass", outcomes: [] },
    ],
  },
  informant: {
    title: "Informant",
    text: "The Bureau wants to know who visits the Archivists' reading room.",
    choices: [
      {
        label: "Sell a list",
        outcomes: [items("coin", 300), standing("bureau", 6), standing("archivists", -10)],
      },
      {
        label: "Tell the Archivists",
        outcomes: [standing("archivists", 6), standing("bureau", -6)],
      },
      { label: "Ignore it", outcomes: [] },
    ],
  },
  "seized-drives": {
    title: "Seized drives",
    text: "The Bureau is auctioning drives it seized from an Archivist cache.",
    choices: [
      {
        label: "Buy 3",
        outcomes: [items("coin", -450), items("drives", 3), standing("bureau", 2)],
      },
      {
        label: "Tip off the Archivists",
        outcomes: [standing("archivists", 5), standing("bureau", -3)],
      },
      { label: "Pass", outcomes: [] },
    ],
  },
  "burn-order": {
    title: "Burn order",
    text: "The Bureau has ordered an Archivist cache burned. The Archivists ask you to move it first.",
    choices: [
      { label: "Move it", outcomes: [standing("archivists", 8), standing("bureau", -8)] },
      {
        label: "Tip off the Bureau",
        outcomes: [standing("bureau", 7), standing("archivists", -12)],
      },
      { label: "Stay out of it", outcomes: [] },
    ],
  },
  "sealed-drive": {
    title: "Sealed drive",
    text: "An Archivist found a drive she can't open and asks you to try.",
    choices: [
      {
        label: "Crack it",
        outcomes: [items("fuzzer", -1), items("data", 60), standing("archivists", 6)],
      },
      {
        label: "Sell it to the Bureau",
        outcomes: [items("coin", 250), standing("bureau", 4), standing("archivists", -8)],
      },
      { label: "Send it back", outcomes: [] },
    ],
  },
  "tape-trade": {
    title: "Tape trade",
    text: "The Archivists will trade a crate of old fiber for data.",
    choices: [
      {
        label: "Trade 80 data",
        outcomes: [items("data", -80), items("fiber", 5), standing("archivists", 3)],
      },
      { label: "Decline", outcomes: [] },
    ],
  },
  mirror: {
    title: "Mirror",
    text: "The Archivists want to run a copy of their library on your rack. The Bureau would notice.",
    choices: [
      { label: "Host it", outcomes: [standing("archivists", 7), standing("bureau", -4)] },
      {
        label: "Charge for it",
        outcomes: [items("coin", 200), standing("archivists", 2), standing("bureau", -4)],
      },
      { label: "Refuse", outcomes: [] },
    ],
  },
} as const satisfies Record<string, Story>;
