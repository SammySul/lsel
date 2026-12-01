# Retheme: from space station to hacker crew

Draft, 2026-12-01. Not started. Sammy confirms the open decisions (section 1)
before any code changes; the names in section 3 are proposals.

## Why

Every lsel app already looks like a terminal in a dystopia: near-black, one red
accent, the MrRobot title face, "hello, friend", a shell 404. lsel-station's
planet, starfield and pastel hulls are the one thing that doesn't fit.

## 1. Open decisions (Sammy)

| Decision  | Proposed                                                                                              | Alternatives                                       |
| --------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Vibe      | Quiet dystopia: a hacker crew in a decaying city. Paranoid and dry, not neon                          | Neon cyberpunk (fights the one-red-accent palette) |
| Premise   | You squat a dead office floor and build a crew that takes over the city's networks, node by node      | A basement; a whole abandoned building             |
| Scope     | A reskin: mechanics and numbers stay, only names, text, art and sound change                          | Also rework systems that don't fit (section 5)     |
| App name  | Keep `lsel-station`: a station is also a workstation. Same domain                                     | Rename (new domain, tunnel route, squares entry)   |
| Scene     | Side cross-section of the building at night: rooms light up as they're built; skyline and rain behind | Pure ASCII/terminal; an abstract network graph     |
| Own world | No show names, characters or plot (no E Corp, no fsociety in game text)                               | —                                                  |

## 2. Saves: wipe

No backwards compatibility: item, module and department ids get renamed freely.

- `SAVE_VERSION` to 3, `MIGRATIONS` emptied; a save at an older version loads
  as a new game (no error, a one-line notice).
- Delete the sync service's rows on twelve after the deploy.
- Update lsel-station's `CLAUDE.md` traps that name the planet and starfield.

## 3. Names (proposals)

Tone rule stays: plain working names, nothing grand. "Data" stays data.

**Departments** (same jobs, same mechanics, same keys 1 to 0)

| Was          | Becomes    | Job                                                                                        |
| ------------ | ---------- | ------------------------------------------------------------------------------------------ |
| Mining       | Scavenging | Pull e-waste from dumps; nothing goes in, runs until stopped                               |
| Salvage      | Phishing   | Each haul is one random find: logins, card numbers, rarely a zero-day (the blueprint drop) |
| Skimming     | Tapping    | Siphon power off the grid; nothing goes in                                                 |
| Hydroponics  | Rooftop    | Planters grow on timers; the crew job cooks meals (fed = 10% faster)                       |
| Refining     | Cracking   | Scrap into chips, dumps into clean data; mastery keeps the input                           |
| Fabrication  | Workbench  | Builds rigs, tools and kits from chips and parts                                           |
| Construction | Build-out  | Rooms, node kits, claim implants                                                           |
| Survey       | Recon      | Scans for data, maps links to the next nodes                                               |
| Research     | Dev        | Spends data on tools kept for good                                                         |
| Trade        | Fencing    | Sells on darknet markets for coin; prices drop with repeat sales                           |

**Rooms** (were modules): Core → Server closet (caps every room's level),
Drone bay → Scrap pile, Refinery → Cracking rig, Habitat → Bunks, Reactor →
Generator, Workshop → Workbench, Greenhouse → Rooftop, Scanner → Antenna, Lab
→ Dev desk, Skimmer bay → Grid tap, Market office → Darknet terminal, Hold →
Lockers; later Dock → Uplink, Shipyard → Botnet controller.

**Tier 1 items**: Credits → Coin; Iron ore → E-waste; Ice → Copper scrap;
Hydrogen → Grid power; Algae → Greens; Iron plate → Chips; Water → Coolant;
Fuel cells → Batteries; Basic parts → Parts; Rations → Meals; Claim beacon →
Implant; Depot kit → Stash kit; Relay kit → Relay kit. Tiers 2 to 6 get their
names with the content (step 7), following the same rule.

**Map**: sectors become nodes, lanes become links. Regions: Home ring → The
block, Inner belt → City grid, The lanes → Corporate net, Borderlands → State
net, Deep field → Old net, Stray space → Dead net.

**Holders**: the Company → the Conglomerate (corporate), the Navy → the Bureau
(state security), the Archive → the Archivists (leakers and hoarders), the
Co-op → the Commons (squatters, mesh nets, independents). Pirates → Gangs;
strays → Rogue bots (left running since the crash). Rivalries stay:
Conglomerate against Commons, Bureau against Archivists.

**Crew**: same four, new bios (Ana fixes whatever is nearest; Ines dug the
Commons' dumps; Carla left the Conglomerate with its admin passwords).

## 4. Art and sound

- **Palette**: the scene drops spec 12.2's 24 colors for the terminal's 16
  (`--term-0` … `--term-15`, from `theme/palette.nix`) plus their dithered
  mixes. Red is yours (lit windows, your nodes); factions get shape plus a
  muted term color.
- **Scene** (`src/web/scene`): `bodies.ts` (planet) and the starfield go;
  `station.ts` and `sprites.ts` redraw the station as the building's floor,
  rooms in fixed slots with three stages each (I, III, V). Jobs still show:
  a runner hauls scrap, the antenna pings, the cracking rig's LEDs, workbench
  sparks, the grid tap hums. Decorative motion: rain and flickering windows
  instead of twinkling stars, still stopped under reduced motion.
- **Map** (`map.ts`): already diamond nodes and dotted lines; restyle only.
  The corner planet becomes the node's building or rack.
- **Sound**: the ambient rumble becomes a server-room hum; effects stay.

## 5. Systems that won't fit as-is (later, not in the reskin)

Unbuilt steps (5 to 7) get their theme before they're built, not now:

- **Fleets and battles** (spec 7): ships become botnets or crews sent at a
  node; guns, beams, missiles against shields, armor, evasion become e.g.
  exploits, floods and phishing against firewalls, encryption and stealth.
  Ship classes become botnet sizes.
- **Fuel** (batteries burned per jump) needs a reason in the new world.
- Spec 7, 8, 9, 12, 13 and appendices A and B are rewritten with the new
  names as part of this work; `docs/decisions.md` gets the why.

## 6. Order of work

1. Sammy confirms section 1 and the names.
2. Content: `src/content/*.ts` (ids, names, about lines, bios, the 42 action
   names), then `bun run check` and the sim tests.
3. Save wipe (section 2).
4. Text in the UI (`src/web/ui`, the guide, notices) and the e2e tests that
   assert names (about 100 hits: Iron, Ring, Mining, Salvage, Habitat, Co-op).
5. Scene: palette, building, room sprites, job motion, map restyle.
6. Sound: the hum.
7. Spec rewrite, decisions entry, `CLAUDE.md` traps.
8. Validate (`nix flake check`, root `bun run build` and `test:e2e`), release,
   clear the sync rows on twelve.

Steps 2 to 4 are mechanical; step 5 is most of the work.
