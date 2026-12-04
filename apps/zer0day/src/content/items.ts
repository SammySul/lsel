// Every item the crew makes, fences or uses, by tier.

import { idsOf } from "./table.ts";

/** `one` is the name of a single one, where it differs from `name`. */
export type Item = { readonly name: string; readonly one?: string; readonly tier: number };

const table = {
  coin: { name: "Coin", tier: 1 },
  "e-waste": { name: "E-waste", tier: 1 },
  runoff: { name: "Runoff", tier: 1 },
  handsets: { name: "Handsets", one: "Handset", tier: 1 },
  greens: { name: "Greens", tier: 1 },
  chips: { name: "Chips", one: "Chip", tier: 1 },
  water: { name: "Water", tier: 1 },
  burner: { name: "Burners", one: "Burner", tier: 1 },
  parts: { name: "Parts", tier: 1 },
  meal: { name: "Meals", one: "Meal", tier: 1 },
  data: { name: "Data", tier: 1 },
  implant: { name: "Implants", one: "Implant", tier: 1 },
  "stash-kit": { name: "Stash kits", one: "Stash kit", tier: 1 },
  "relay-kit": { name: "Relay kits", one: "Relay kit", tier: 1 },
  "tripwire-kit": { name: "Tripwire kits", one: "Tripwire kit", tier: 1 },
  "cable-ends": { name: "Cable ends", tier: 2 },
  "dead-disks": { name: "Dead disks", one: "Dead disk", tier: 2 },
  fiber: { name: "Fiber", tier: 2 },
  drives: { name: "Drives", one: "Drive", tier: 2 },
  board: { name: "Boards", one: "Board", tier: 1 },
  circuits: { name: "Circuits", one: "Circuit", tier: 2 },
  laptop: { name: "Laptops", one: "Laptop", tier: 2 },
  "server-scrap": { name: "Server scrap", tier: 3 },
  "server-boards": { name: "Server boards", one: "Server board", tier: 3 },
  coolant: { name: "Coolant", tier: 3 },
  controllers: { name: "Controllers", one: "Controller", tier: 3 },
  tower: { name: "Towers", one: "Tower", tier: 3 },
  "shielded-scrap": { name: "Shielded scrap", tier: 4 },
  shielding: { name: "Shielding", tier: 4 },
  filters: { name: "Filters", one: "Filter", tier: 4 },
  "power-supplies": { name: "Power supplies", one: "Power supply", tier: 4 },
  rack: { name: "Racks", one: "Rack", tier: 4 },
  "tape-reels": { name: "Tape reels", one: "Tape reel", tier: 5 },
  tape: { name: "Tape", tier: 5 },
  "clean-terminals": { name: "Clean terminals", one: "Clean terminal", tier: 5 },
  processors: { name: "Processors", one: "Processor", tier: 5 },
  cluster: { name: "Clusters", one: "Cluster", tier: 5 },
  "ping-flood": { name: "Ping floods", one: "Ping flood", tier: 1 },
  "syn-flood": { name: "SYN floods", one: "SYN flood", tier: 1 },
  fuzzer: { name: "Fuzzers", one: "Fuzzer", tier: 1 },
  "stack-smash": { name: "Stack smashes", one: "Stack smash", tier: 1 },
  "spam-run": { name: "Spam runs", one: "Spam run", tier: 1 },
  "spear-phish": { name: "Spear phishes", one: "Spear phish", tier: 1 },
  "packet-filter": { name: "Packet filters", one: "Packet filter", tier: 1 },
  lockdown: { name: "Lockdowns", one: "Lockdown", tier: 1 },
  "proxy-chain": { name: "Proxy chains", one: "Proxy chain", tier: 1 },
  patch: { name: "Patches", one: "Patch", tier: 1 },
  "brokers-ledger": { name: "Broker's ledgers", one: "Broker's ledger", tier: 1 },
  "toll-tag": { name: "Toll tags", one: "Toll tag", tier: 1 },
  "line-surge": { name: "Line surges", one: "Line surge", tier: 2 },
  "token-box": { name: "Token boxes", one: "Token box", tier: 2 },
  "commons-tokens": { name: "Commons tokens", one: "Commons token", tier: 1 },
  "conglomerate-tokens": { name: "Conglomerate tokens", one: "Conglomerate token", tier: 1 },
  "bureau-tokens": { name: "Bureau tokens", one: "Bureau token", tier: 1 },
  "archivists-tokens": { name: "Archivist tokens", one: "Archivist token", tier: 1 },
  "zero-click": { name: "Zero-clicks", one: "Zero-click", tier: 3 },
  "mirror-rack": { name: "Mirror racks", one: "Mirror rack", tier: 3 },
  "forged-pass": { name: "Forged passes", one: "Forged pass", tier: 4 },
  scrambler: { name: "Scramblers", one: "Scrambler", tier: 4 },
  bookworm: { name: "Bookworms", one: "Bookworm", tier: 5 },
  reflector: { name: "Reflectors", one: "Reflector", tier: 5 },
} as const satisfies Record<string, Item>;

export type ItemId = keyof typeof table;
export const ITEMS: Readonly<Record<ItemId, Item>> = table;
export const ITEM_IDS = idsOf(table);

export type Stack = { readonly item: ItemId; readonly amount: number };
