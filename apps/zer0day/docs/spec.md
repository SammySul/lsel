# zer0day: game specification

A single-player idle game in the browser about a hacker crew in a decaying
city. You squat a dead office floor, train departments, build the floor out
room by room, send botnets to take the city's networks node by node, and manage
standing with four factions.

Status: design agreed in five question rounds on 2026-11-16, defaults confirmed
on 2026-11-18, as a space station game (lsel-station). Rethemed on 2026-12-03:
the mechanics and numbers stayed, the world, the names, the scene and the app's
name changed (lsel's `docs/decisions.md` has the why). Steps 0 to 4 of the build
order (section 15) and sound are built.

How to read this document:

- **Locked** items were chosen by the user and are not to be changed without asking.
- **Default** items were decided by Claude without a question and confirmed
  afterwards. They are listed together in section 16.
- Stack and look follow lsel's `STACK.md` and `DESIGN.md`; where this document
  is silent, they decide.
- Every number is **tunable** unless marked fixed. Structure is fixed; numbers
  get adjusted by the balance simulator (section 14.7) and by play.

---

## 1. Pillars

1. **Something is always finishing.** Action bars complete every few seconds, a
   room every few hours, a node every few days.
2. **Progress is visible.** The floor plan fills in as rooms are built and the
   node map fills in with your color.
3. **Being away is never punished.** Nothing starves, expires, or is taken while
   the game is closed.
4. **Plain-spoken.** Names are what people working there would call things.
   No lore dumps.

Locked decisions:

| Area             | Decision                                                                                              |
| ---------------- | ----------------------------------------------------------------------------------------------------- |
| Players          | Single-player, AI factions                                                                            |
| Role of conquest | The gate between resource tiers, not the whole game                                                   |
| World            | A quiet dystopia: a hacker crew in a decaying city, years after the crash. Paranoid and dry, not neon |
| Homage           | Mr. Robot's voice and look, in its own world: no names, characters or plot from the show (section 13) |
| Premise          | You squat a dead office floor and build a crew that takes the city's networks, node by node           |
| Scene            | Text only, as a terminal draws it: the floor plan; the node map when Map is picked in the rail        |
| Parallelism      | Crew slots: one job at first, more crew means more jobs at once                                       |
| Departments      | Ten (section 5), plus botnets                                                                         |
| Crew             | Named, each with one specialty; no crew levels                                                        |
| Territory        | Never lost; hostile neighbors can raid a node and cut its output                                      |
| Cells            | Each node of yours gets a small specialized cell                                                      |
| Fights           | Automatic, on timers, watched in the scene                                                            |
| Factions         | The Conglomerate, the Bureau, the Archivists, the Commons; gangs and rogue bots are always hostile    |
| Faction endgame  | Conquer or absorb                                                                                     |
| Rivalries        | Sides matter: Conglomerate against Commons, Bureau against Archivists                                 |
| Events           | Queued choice events that never expire                                                                |
| Length           | About three months of real time to finish everything                                                  |
| Audience         | Personal on twelve, built so it could be opened to anyone later                                       |
| Saves            | Local saves plus a sync service from the first deployed version                                       |
| Folder           | `lsel/apps/zer0day` (`lsel` is the home base)                                                         |

---

## 2. Core loops

| Loop    | Length        | What happens                                                                              |
| ------- | ------------- | ----------------------------------------------------------------------------------------- |
| Action  | 2 to 15 s     | A job's bar fills: inputs are consumed, outputs, department XP and mastery XP are granted |
| Session | minutes       | Collect, reassign crew, queue a room, send a botnet, answer an event                      |
| Unlock  | hours         | A level or room opens a new item, recipe, crew slot or department                         |
| Tier    | days to weeks | A node falls or a faction grants access; a new resource tier opens                        |
| Arc     | months        | Four factions resolved, the dead net cleared, completion log filled                       |

---

## 3. Time and simulation

- The game is a deterministic simulation advanced in fixed ticks of 200 ms.
- All randomness comes from a seeded generator stored in the save.
- **Offline progress:** on load, the time since the last save is simulated, up to
  a cap of 24 hours. Everything runs offline, including fights, except that
  raids and events are not generated (events already queued stay queued).
- After catching up, a "While you were away" summary lists resources gained,
  levels gained, rooms finished and fights won or lost.
- The live game and the offline catch-up use the same tick function, so the
  result is identical whether the tab was open or closed.

---

## 4. Crew and jobs

- A **job** is one crew member assigned to one action in one department, such as
  Scavenging the e-waste dump. It repeats until reassigned.
- If a job's inputs run out it idles, shows why, and resumes by itself when
  inputs return.
- **Crew slots** set how many jobs run at once.

| Slot   | Source                        |
| ------ | ----------------------------- |
| 1      | Start                         |
| 2 to 6 | Bunks levels I to V           |
| 7      | Dev: `sh1ft-r0ta.ics`         |
| 8      | Commons capstone: Open hiring |

- The roster can hold more crew than there are slots (a bench of 4), so
  specialists can be swapped in.
- Each crew member has a name, a one-line bio, a home faction or none, and one
  specialty: a bonus to speed, yield or XP in one department.
- You start with one generalist. Others are hired for coin when a faction's
  standing reaches the required rank. The Commons offers the most.
- Until hiring is built (step 6), each Bunks level brings the next crew
  member for free. After that only Bunks I does.
- A job that is taken off a started bar gets its inputs back. A room project
  is paid for once and keeps its progress while nobody is on it.
- About 24 crew exist in total. Sample roster in appendix A.
- **Meals:** each working crew member eats a meal whenever the last runs out,
  if any are in stock, giving the Fed buff (+10% job speed): an hour for a
  plain meal, longer for better ones (section 5.1). With no meals there is no
  buff and no penalty.

Botnets do not use crew slots (section 7).

---

## 5. Departments

Each department has levels 1 to 99. Items unlock at levels 1, 15, 30, 45, 60
and 75, matching the six resource tiers; level 90 unlocks a capstone item.

XP needed for the next level is `round(60 × 1.1^(level − 1))`, about 6.8 million
in total to reach 99. Target: about 500 crew-hours of a department's jobs to
reach 99.

As built, each department's capstone is made once in that department at level
90, from tier 6 materials, in 4 hours (7,200 XP). Lifting's takes bot cores
and Hydroponics' feasts, with core arrays.

| Department  | Capstone       | Costs                          | Gives                                     |
| ----------- | -------------- | ------------------------------ | ----------------------------------------- |
| Scavenging  | Hand truck     | 1,500 bot shells               | Every run brings back twice as much       |
| Break-ins   | Master key     | 500 bot alloy, 500 wiped cores | Every haul rolls its loot table twice     |
| Lifting     | SIM splitter   | 1,000 handsets, 50 core arrays | Burners come out double                   |
| Hydroponics | CO2 tank       | 1,000 meals, 50 core arrays    | Beds grow 100% faster                     |
| Cleaning    | Solvent still  | 500 bot alloy, 500 wiped cores | Twice the chance to keep the input        |
| Hardware    | Pick-and-place | 100 core arrays                | Payloads and defenses build twice as fast |
| Build-out   | Scissor lift   | 2 mainframes, 50 core arrays   | Rooms build in half the time              |
| Recon       | Dish array     | 5,000 data, 50 core arrays     | Traces take half the time                 |
| Dev         | sh4red-l1b.so  | 10,000 data, 50 core arrays    | Tools cost half the data                  |
| Fencing     | Buyer list     | 100,000 coin, 50 core arrays   | Sales pay 25% more                        |

### 5.1 Resource tiers

Raw resources of tier N exist only in tier N nodes. You get access by owning
a node there, by holding a protectorate, or through scavenging rights from the
faction that owns it (rank Trusted).

Tier 1 is built. Of tier 2 (0.13.0): Scavenging's cable ends (level 15) and
dead disks (18), Cleaning's fiber (15) and drives (17), each from two of
them, and Break-ins' phone shops (15: fiber, drives, data or coin). A job of
tier 2 says what it needs until there is access: a grid node of yours, a
protectorate there, or Trusted with a faction holding a grid node (the
Commons). Scrappers on a grid node give cable ends and dead disks. Fiber and
drives can still be bought from the Commons. Circuits and laptops are built
(section 7.7).

Each tier from 2 to 6 has a lifted good and a crop, both needing the tier's
access. Lifting takes tablets, notebooks, radios, terminals and bot cores at
levels 15, 30, 45, 60 and 75, in 6 to 14 s, as long as the tier's
scavenging. Cleaning wipes 2 of them into 3, 5, 8, 12 and 20 burners (levels
16, 31, 46, 61, 76), for the deep ops that burn many. Grow room beds take
beans, grain, peppers, fruit and mushrooms at Hydroponics 15, 30, 45, 60 and
75: 4 a harvest, in 10 to 30 minutes, for 3 to 8 water. Hydroponics cooks 2
of a crop and 1 water into hearty meals, square meals, hot meals, fresh meals
and feasts. A crew member eats the best meal in the lockers; every meal gives
the same +10%, and a better one keeps it longer: 2 to 6 hours of work against
a plain meal's one. (Longer, not stronger, so the save needs no record of what
was eaten.) Tier 3's lifted good is notebooks, since laptops are the rig.

Of tier 3: Scavenging's server scrap (level 30), Cleaning's server boards (30,
from 2 server scrap) and coolant (32, from 2 server scrap and 1 water),
Break-ins' branch offices (30: server boards, coolant, data or coin), and
Hardware's controllers (30, from 2 server boards and 1 coolant). Access is as
for tier 2, through a corporate node: the Conglomerate, or a gang node taken.
Scrappers on a corporate node give server scrap. The Conglomerate's market
buys 5 controllers for 300 coin.

Of tier 4: Scavenging's shielded scrap (level 45), Cleaning's shielding (45,
from 2 shielded scrap) and filters (47, from 2 shielded scrap and 1 water),
Break-ins' depots (45: shielding, filters, data or coin), and Hardware's power
supplies (45, from 2 shielding and 1 filter). Access is through a state node:
the Bureau, or a gang node taken. Scrappers on a state node give shielded
scrap. The Bureau's market buys 5 power supplies for 650 coin.
Of tier 5: Scavenging's tape reels (level 60), Cleaning's tape (60, from 2
tape reels) and clean terminals (62, from 2 tape reels and 1 water),
Break-ins' old exchanges (60: tape, clean terminals, data or coin), and
Hardware's processors (60, from 2 tape and 1 clean terminals). Access is
through a deep node: the Archivists, or a rogue bot node taken. Scrappers on a
deep node give tape reels. The Archivists' market buys 5 processors for 750
coin. The other names are working names until their content is built (step
7).

Of tier 6: Scavenging's bot shells (level 75), Cleaning's bot alloy (75, from
2 bot shells) and wiped cores (77, from 2 bot shells and 1 water), Break-ins'
dead farms (75: bot alloy, wiped cores, data or coin), and Hardware's core
arrays (75, from 2 bot alloy and 1 wiped core). Rogue bots hold every dead
node, so access is only through one taken. Scrappers on a dead node give bot
shells. No market buys core arrays, and no room level uses tier 6: rooms stop
at V.

| Tier | Network       | Scavenged              | Lifted    | Break-ins      | Crop      | Cleaned                | Component      | Rig class |
| ---- | ------------- | ---------------------- | --------- | -------------- | --------- | ---------------------- | -------------- | --------- |
| 1    | The block     | E-waste, runoff        | Handsets  | Office parks   | Greens    | Chips, water, burners  | Parts          | Board     |
| 2    | City grid     | Cable ends, dead disks | Tablets   | Phone shops    | Beans     | Fiber, drives          | Circuits       | Laptop    |
| 3    | Corporate net | Server scrap           | Notebooks | Branch offices | Grain     | Server boards, coolant | Controllers    | Tower     |
| 4    | State net     | Shielded scrap         | Radios    | Depots         | Peppers   | Shielding, filters     | Power supplies | Rack      |
| 5    | Deep net      | Tape reels             | Terminals | Old exchanges  | Fruit     | Tape, clean terminals  | Processors     | Cluster   |
| 6    | Dead net      | Bot shells             | Bot cores | Dead farms     | Mushrooms | Bot alloy, wiped cores | Core arrays    | Mainframe |

Coin is the currency. It comes from fencing, loot and contracts, and is
spent on hiring, market purchases, tribute and some room costs.

The Lockers limit how much of each item the floor keeps: 500 at first, then
1,000, 2,500, 5,000, 10,000 and 25,000 with Lockers I to V. A job whose output has
no space waits, as one short of inputs does; so do grown beds and cells.
Nothing already held is taken, even above the limit. Coin has no limit.
(Changed from "no storage caps" on 2026-11-19: a night away paid for everything.)

### 5.2 The ten departments

| #   | Department  | Needs                          | Job                                                                                            | Special mechanic                                                                                    | Seen in the scene as                                      |
| --- | ----------- | ------------------------------ | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 1   | Scavenging  | Freight elevator               | A run to a dump, or the rain barrels; yields e-waste and runoff                                | Small chance of a sealed drive (sell, or give to Dev)                                               | A runner leaves by the elevator and comes back            |
| 2   | Break-ins   | Freight elevator, badge cloner | Walk into a kind of place after hours; each action rolls a loot table                          | Rare zero-days unlock recipes found nowhere else; very rare tapes for the Archivists                | A second runner at the elevator                           |
| 3   | Lifting     | Faraday cage                   | Lift handsets from kiosks and pockets                                                          | Handsets become burners, which botnets burn a hop at a time                                         | A runner leaves the cage and comes back                   |
| 4   | Hydroponics | Grow room                      | Grow beds run on timers with no crew; the crew job cooks crops into meals                      | Beds per Grow room level; auto-replant from Dev                                                     | Each bed grows from `.` to `Y`; steam while someone cooks |
| 5   | Cleaning    | Cleanroom                      | E-waste, runoff and handsets into chips, water and burners                                     | Mastery gives a chance to keep the input                                                            | The cleanroom's fans turn                                 |
| 6   | Hardware    | Workbench                      | Components, tools (the tool tier for gathering), payloads, defenses, patches                   | Mastery gives a chance of a double                                                                  | Sparks at the workbench                                   |
| 7   | Build-out   | Server closet                  | Long projects: the floor's rooms, cell kits, rigs, implants                                    | One project per assigned crew; 5 minutes to 12 hours                                                | A bar in the room being built, then the room is lit       |
| 8   | Recon       | Antenna                        | Scan a node: reveals nodes, resource sites, targets, vaults; yields data                       | Per-node mastery raises that node's yields                                                          | The antenna pings                                         |
| 9   | Dev         | Dev desk                       | Spend data on tools (about 60 in four branches: industry, floor, botnets, diplomacy)           | Kept for good, for example auto-replant, the shift rota, a third botnet, an extra cell slot         | A prompt types at the dev desk                            |
| 10  | Fencing     | Dead drop                      | A run through a faction's market: sell what they want for coin and standing; buy what you lack | Selling one good repeatedly lowers its price by up to 30%, recovering over time; delivery contracts | A runner leaves by the dead drop and comes back           |

As built so far (tier 1), with what was decided on the way:

- **Break-ins** opens with a badge cloner, made once in Hardware from parts,
  not with Freight elevator II: level II needs tier 2 materials and office
  parks are tier 1.
- **Recon** scans the block for data until the map exists (step 4).
- **Only what has a use is built:** tool tiers arrive with tier 2, and Dev has
  the eight tools that affect systems that exist, and eight botnet tools once
  there is an Uplink (section 7.7). Botnet gear is built at the
  Workbench once there is an Uplink, and a botnet burns the burners that
  Lifting and Cleaning make (section 7.7).
- **Hydroponics:** a bed is planted for 2 water, grows greens in 5 minutes and
  empties when harvested; a meal is 2 greens and 1 water. Crops have no
  mastery yet.
- **Things made once** (a room level, the badge cloner, one of Dev's tools)
  share one mechanism: paid for once, one crew member, progress kept while
  paused.
- **What Dev writes is named as the file it is** (`dump-m4p.kml`, `j1gs.stl`,
  `repl4nt.cron`), spelled the way the show names its episodes; what it gives
  is said in plain words beside it.
- **The top bar** shows the items the selected department works with, and
  meals; pinning four comes later.

Opening order: Scavenging, Cleaning and Build-out are available from the start.
The rest open as their rooms are built, in roughly this order: Hardware,
Recon, Break-ins, botnets, Hydroponics, Dev, Fencing, Lifting.

### 5.3 The floor's rooms

Fourteen rooms, each with levels I to V. A level-up is a Build-out project.
Each room has a fixed place on the floor plan, so there is no placement puzzle.

Level N of a room is built from tier N materials, so crew slots and the
other room bonuses arrive with the tiers. The Server closet's level caps every
other room's.

| Room             | Effect per level                                     |
| ---------------- | ---------------------------------------------------- |
| Server closet    | Present at start; gates the level cap of other rooms |
| Bunks            | +1 crew slot                                         |
| Freight elevator | Opens Scavenging; raises the tool tier limit         |
| Cleanroom        | Opens Cleaning tiers                                 |
| Workbench        | Opens Hardware tiers                                 |
| Grow room        | Opens Hydroponics; +2 grow beds                      |
| Faraday cage     | Opens Lifting tiers                                  |
| Antenna          | Opens Recon; raises scan range                       |
| Dev desk         | Opens Dev branches                                   |
| Dead drop        | Opens Fencing; +1 concurrent run                     |
| Uplink           | Opens botnets; levels III and V give botnets 2 and 3 |
| Rack room        | Raises the rig class that can be built               |
| Generator        | +2% speed to all jobs                                |
| Lockers          | Raises how much of each item is kept (section 5.1)   |

As built: every room has level I. Level II, from fiber and drives: Server
closet (Build-out 15, 2 hours), Bunks, Generator and Lockers (15), Rack room
and Uplink (20; Uplink II adds 10 circuits). Level III, from server boards
and coolant: Server closet (Build-out 30, 4 hours), Bunks, Generator and
Lockers (30, 1.5 to 3 hours), Uplink (68) and Rack room (80), the last two
with 20 controllers each. Uplink III gives the second botnet. Level IV, from
shielding and filters: Server closet (Build-out 45, 6 hours), Bunks, Generator
and Lockers (45, 2.25 to 4.5 hours), Uplink (48) and Rack room (89), the last
two with 30 power supplies each. Level V, from
tape and clean terminals, after level IV: Server closet (Build-out 60, 8
hours), Bunks, Generator and Lockers (60, 3 to 6 hours), Uplink (93) and Rack
room (93), the last two with 30 processors each. Uplink V gives the third
botnet. Uplink III and V and the Rack rooms from III up wait for Build-out
levels far past their tier's: the rig classes, and with them the fights past
tier 4, pace the game's months (section 14.7).

---

## 6. Mastery

- Every item (each dump, recipe, break-in target, run and so on) has its
  own mastery level, 1 to 99, raised by doing that action.
- Mastery thresholds at 10, 25, 50, 75 and 99 give that item bonuses in the
  department's style: faster, more yield, cheaper, or better rolls.
- A share of all mastery XP also fills the **department pool**. Pool checkpoints
  at 10%, 25%, 50% and 95% give department-wide bonuses, and pool XP can be
  spent to raise any item's mastery in that department.
- Numbers, all tunable: a second of an action is one mastery XP; the next
  mastery level costs `round(6 × 1.08^(level − 1))`, about 141,000 to reach
  99. The thresholds give a 5, 10, 15, 20 and 30% chance: of double output in
  Scavenging, of keeping the input in Cleaning, of double coin on a Fencing sale
  (buy runs have no mastery, decided 2026-11-18). Half of all mastery XP also goes
  to the pool, which is full at half of its items' mastery to 99; its
  checkpoints give +3% speed, +5% chance, +5% speed and +10% chance.
- Things built once, such as rooms, have no mastery.

---

## 7. Botnets and ops

Rethemed from fleets and battles on 2026-12-03, before any of it was built: the
structure and numbers are the fleet design's, the nouns are the network's.

### 7.1 Rigs, bots and botnets

- A **bot** is a rig of yours running out on the net. Rigs are Build-out
  projects; payloads and defenses come from Hardware.
- Six rig classes, one per tier: board, laptop, tower, rack, cluster,
  mainframe. Each has uptime, firewall, hardening, stealth, speed and slots for
  payloads, defenses and utilities.
- Up to three botnets (Uplink levels). Bots per botnet grow with Command level:
  1 bot at level 1, then +1 at 10, 25, 45, 65 and 85, to a maximum of 6.
- An op is routed link by link, taking seconds to minutes, and each hop burns
  a burner: a hop that is used twice gets traced. A botnet without burners
  cannot go out; nothing else is affected.

### 7.2 Payloads and defenses

Three payload types and three defense types. Every hostile leans on one
defense, so you read the target and fit accordingly.

| Payload  | Strong against (×1.5) | Weak against (×0.75) |
| -------- | --------------------- | -------------------- |
| Floods   | Firewalls             | Stealth              |
| Exploits | Hardening             | Firewalls            |
| Lures    | Stealth               | Hardening            |

Each payload tier has a rapid and a heavy variant. Twelve unique pieces drop
from vaults.

### 7.3 How a fight runs

- Each bot attacks on its own timer (2 to 4 s). A hit is rolled from accuracy
  against stealth, then damage is rolled in a range and multiplied by the table
  above.
- Damage hits the firewall first, then uptime. A firewall comes back up;
  uptime does not.
- **Patches** are applied automatically when a bot's uptime falls below a
  threshold you set (default 40%).
- A bot at zero uptime is knocked offline and leaves the fight. Bots are never
  lost. If all are offline the botnet comes home and needs time to rebuild.
- Targets are taken in formation order, which you arrange.

Ops levels, 1 to 99: **Floods**, **Exploits** and **Lures** (from damage dealt
with that type), **Defense** (from damage absorbed) and **Command** (from
wins).

### 7.4 Where botnets fight

| Type     | What it is                                                         | Reward                                |
| -------- | ------------------------------------------------------------------ | ------------------------------------- |
| Sweep    | Endless hostile groups on a node you can reach                     | Steady loot and XP                    |
| Vault    | A fixed run of waves ending in a boss; twelve in total, two a tier | First-clear reward and a unique piece |
| Garrison | The waves defending a node                                         | The node becomes yours                |
| Raid     | Hostiles hitting one of your nodes                                 | Restores the cell's output            |

Vaults: the Pawn shop, the Tollbooth (tier 1); Substation 9, the Arcade (2);
the Paywall, Dead Exchange (3); Checkpoint, the Wire room (4); Quiet Stacks,
the Mirror (5); the Swarm, Root (6, the final fight).

Hostiles: gangs run from lookout to kingpin across the tiers; rogue bots run
from crawler to root process. Faction forces appear only if you go to war with
them.

### 7.5 Bounties

Each faction offers takedown contracts: knock a number of a named hostile
offline on a named node. One bounty is active at a time; rerolling costs coin.
Rewards are standing, coin and bounty tokens spent in that faction's shop.

### 7.6 Raids

- A raid can start only while the game is open, and only one is active at a
  time.
- It targets a cell bordering gang, rogue bot or at-war faction nodes, and
  halves that cell's output until a botnet repels it.
- Tripwires on the cell lower the chance and repel weak raids alone.
- The floor itself is never raided.

### 7.7 As built in step 5

Tier 1, with what was decided on the way. Every number is a first tuning,
checked by playing each setup 40 times (`src/sim/balance.test.ts`).

- **Rooms:** Uplink I (Build-out 6) gives the first botnet and the Botnets
  view; Rack room I (Build-out 7) lets Build-out make boards. Hardware makes
  the gear once there is an Uplink.
- **The board:** uptime 180, firewall 60, stealth 5%, one payload and one
  defense. A firewall gets 2% of itself back each second.
- **Payloads:** a rapid one (9 to 15 every 2 s, 85% accurate) and a heavy one
  (21 to 33 every 4 s, 80%) of each type: ping flood and SYN flood, fuzzer and
  stack smash, spam run and spear phish.
- **Defenses:** packet filter (firewall +45), lockdown (hardening 4, taken off
  every hit), proxy chain (stealth +20%). A bot leans on the type it carries,
  so the table of section 7.2 works against your bots as it does for them.
- **Hostiles:** lookout (stealth), tagger (firewall) and bruiser (hardening) on
  tier 1; dealer, jammer and enforcer on tier 2; fixer, spoofer and heavy on
  tier 3; courier, jammer crew and bruiser crew on tier 4; the rogue bots
  crawler, spammer and daemon on tier 5. The Dead net's rogue bots are
  listed below; a faction's node is held by its forces (section 9.7).
- **Going out:** a burner for each link between home and the node, taken as
  the botnet leaves, and 5 seconds a hop each way. The way back is free.
- **Sweeps** run on any traced node no faction holds, your own included, so
  the block never runs out of them. Each hostile beaten pays one roll of its
  loot; a group pays Command XP, and the next arrives 3 seconds later.
- **Garrisons** are three waves on a gang or rogue bot node. The last one
  beaten makes the node yours, with a cell to set up.
- **Vaults** sit on nodes the seed picks (a tier's vaults take its nodes in
  the order of the nodes' own seeds), so they are never stored. Three waves,
  the last with a boss. The Pawn shop's first clear pays 150 coin and the
  Broker's ledger (a lure, 30 to 42 every 4 s, 90%); the Tollbooth's pays 250
  coin and the toll tag (hardening 6, firewall +30). A cleared vault can be run
  again for its loot.
- **Patches** give back 40% of a bot's uptime, at most one every 30 seconds a
  bot, under a threshold of never, 20, 40, 60 or 80%.
- **Home:** every bot knocked offline ends the op. At home a bot is whole
  again in 2 minutes, and a botnet goes out only with every bot whole. Gear
  changes hands only at home.
- **Ops levels** use the departments' curve. A point of damage dealt or taken
  is 0.3 XP; a level of a payload type adds 1% to its damage, a Defense level
  takes 0.5% off what is taken (to half at most), and Command adds bots.
- **How hard:** a lone board without a defense sweeps 1 to 12 groups. One
  board takes the block's garrison in under half its tries, two fitted for it
  always do. The Pawn shop wants two boards with lures; the Tollbooth is won
  about half the time by two fitted for it.
- **Tier 2's vaults** (0.11.0): Substation 9 (the Lineman, a firewall boss;
  600 coin and the line surge, a flood payload of 39 to 54 every 4 s) and the
  Arcade (the Owner, a stealth boss; 800 coin and the token box, a stealth
  defense with firewall +30 and stealth +30%). Three boards fitted for them,
  with tier 1's unique pieces, win about half their tries; two almost never.
  A tier 2 gang garrison is taken by three boards nearly every time.
- **Laptops** (0.14.0): tier 2's rig, built at Build-out 20 with Rack room
  II from 10 circuits (Hardware 15: 2 fiber and a drive each) and 20 parts.
  Uptime 200, firewall 60, stealth 5%, two payloads and one defense; each
  payload slot has its own select, and fitting into a slot swaps only that
  slot's piece. Two laptops win Substation 9 38 times in 40.
- **Dev's botnet tools:** eight, listed once there is an Uplink, from Dev 10
  to 40 for 150 to 800 data: `h0tf1x.diff` (patches give back 50%),
  `r0ute-t4ble.conf` (hops take 4 seconds), `fl00d-g4te.c`, `sh3llc0de.asm`
  and `b41t-k1t.html` (floods, exploits or lures 10% harder, added to the
  level's multiplier), `r3image.iso` (bots at home rebuilt half again as fast,
  stacking with Repair benches), `iptabl3s.rules` (a bot's firewall gets 3% a
  second back; hostiles' stay at 2%) and `m0dul4r.yaml` (a fourth add-on slot
  in every cell).
- **Tier 3's fights:** the Corporate net's gangs are the fixer (stealth 40%),
  the spoofer (firewall 170) and the heavy (hardening 12, exploits of 42 to
  66). The Paywall ends with the Auditor (a hardening boss; 1,500 coin and the
  zero-click, an exploit of 54 to 72 every 4 s, 90%); Dead Exchange with the
  Founder (a firewall boss; 2,000 coin and the mirror rack, a firewall defense
  with firewall +90 and stealth +10%). Two towers fitted for either win about
  half their tries (18 and 19 in 40), two laptops never, three laptops less
  often than two towers. A tier 3 gang garrison: one tower never, two 17 times
  in 40, three always.
- **Towers:** tier 3's rig, built at Build-out 81 with Rack room III from 10
  controllers and 30 parts. Uptime 300, firewall 90, stealth 5%, two payloads
  and two defenses, each slot with its own select.
- **Tier 4's fights:** the State net's gangs are the courier (stealth 45%), the
  jammer crew (firewall 270) and the bruiser crew (hardening 18, exploits of 63
  to 96). Checkpoint ends with the Sergeant (a hardening boss; 4,000 coin and
  the forged pass, a lure of 66 to 90 every 4 s, 90%); the Wire room with the
  Handler (a stealth boss; 5,000 coin and the scrambler, a stealth defense with
  firewall +60 and stealth +35%). Two racks fitted for either win about half
  their tries (20 and 22 in 40), two towers never, three towers rarely (0 and 5
  in 40). A tier 4 gang garrison: one rack never, two 17 times in 40, three
  always.
- **Racks:** tier 4's rig, built at Build-out 90 with Rack room IV from 10
  power supplies and 40 parts. Uptime 450, firewall 135, stealth 5%, three
  payloads and two defenses.
- **Tier 5's fights:** the Deep net's rogue bots, left running since the
  crash, are the crawler (stealth 45%), the spammer (firewall 380) and the
  daemon (hardening 14, exploits of 90 to 140); they sweep, hold and raid from
  the bots' nodes. Quiet Stacks ends with the Librarian (a stealth boss; 4,000
  coin and the bookworm, a lure of 84 to 108 every 4 s, 90%); the Mirror with
  the Twin (a hardening boss; 5,000 coin and the reflector, a hardening
  defense with hardening 14 and firewall +120). Two clusters fitted for either
  win about half their tries (20 and 22 in 40); two or three towers never. A
  rogue bot garrison: one cluster never, two 14 times in 40, three always,
  three towers never.
- **Clusters:** tier 5's rig, built at Build-out 94 with Rack room V from 10
  processors and 50 parts. Uptime 675, firewall 200, stealth 5%, three
  payloads and three defenses.
- **Tier 6's fights:** the Dead net is held by rogue bots, the strongest
  regular hostiles: the swarm node (stealth 45%, lures of 60 to 90), the
  watchdog (firewall 500) and the hardened process (hardening 18, exploits of
  100 to 150). A garrison is three waves of two, a raid two. The Swarm ends
  with the swarm core (a stealth boss; 10,000 coin and the swarm call, a flood
  of 72 to 96 every 4 s, 90%). Root, the final fight, is four waves ending in
  Root process (uptime 4,500, firewall 600, hardening 20, exploits of 165 to
  245); its first clear pays 25,000 coin and the root key (a hardening defense
  with firewall +150, hardening 16 and stealth +10%), and its notice says the
  net is yours. Root always sits on the Root node; the Swarm takes the Dead
  net's first node by seed. Fitted with tier 1's gear and the unique pieces of
  tiers 1 to 3: a garrison is taken by one mainframe never, two 19 times in
  40, three always; two mainframes win the Swarm 19 times in 40; Root is won
  by three 12 times in 40 and by two twice (`src/sim/tier6-balance.test.ts`).
- **Mainframes:** tier 6's rig, built at Build-out 95 with Rack room V from 10
  core arrays and 100 parts. Uptime 1,350, firewall 400, stealth 5%, three
  payloads and three defenses: about two clusters.
- **More than one botnet:** the panel shows one at a time, picked with a
  button per botnet or `v` for the next; its targets, recall and the scene
  follow the pick. With one botnet there is no picker.
- **Not built yet:** utilities, formation beyond the order of the bots, rigs
  past the rack, and the fifth cell slot.
- **Not built yet:** utilities, formation beyond the order of the bots, Uplink
  V and the third botnet (waiting for Server closet V), the rack and the
  mainframe, and the fifth cell slot.
  V and the third botnet (waiting for Server closet V), Rack room V (so the
  mainframe can't be built yet), and the fifth cell slot.

---

## 8. Map, nodes and cells

### 8.1 The map

36 nodes joined by links. Nodes not yet traced are hidden until Recon traces a
link from a neighboring node you own or have visited.

As built in step 4:

- **The map is generated per game** from its seed: a column per tier, the
  table's holders shuffled within each tier, links mostly between neighboring
  tiers, and every node reachable from home. Only the seed is stored.
  `?seed=<n>` in the address fixes the seed, for tests and for sharing a map.
- **Tracing** is a 2-minute Recon job, from level 2, that puts the
  lowest-numbered hidden node next to one of yours on the map.
- **Tier 2 materials** are bought at the Commons' market, or made from the
  grid's scrap once there is access (section 5.1). A faction's market opens
  once one of its nodes is traced.
- **Fencing** runs earn coin only; standing and contracts come with factions
  (step 6). Each sale of a good lowers its price 3%, to at most 30%, and it
  recovers 3% every 5 minutes. One run at a time per Dead drop level and
  Stall.
- The map scene marks each holder with its own character as well as color, and
  brackets the selected node.

| Tier | Network       | Nodes | Held by                    |
| ---- | ------------- | ----- | -------------------------- |
| 1    | The block     | 5     | Home, 3 unclaimed, 1 gang  |
| 2    | City grid     | 6     | 4 Commons, 2 gang          |
| 3    | Corporate net | 6     | 4 Conglomerate, 2 gang     |
| 4    | State net     | 6     | 4 Bureau, 2 gang           |
| 5    | Deep net      | 6     | 4 Archivists, 2 rogue bots |
| 6    | Dead net      | 7     | 6 rogue bots, plus Root    |

Every tier has at least two nodes that belong to no faction, so progress
never requires going to war with one.

### 8.2 Taking a node

| Node is           | How it becomes yours                                                          |
| ----------------- | ----------------------------------------------------------------------------- |
| Unclaimed         | Plant an implant (Build-out)                                                  |
| Gang or rogue bot | Beat its garrison                                                             |
| Faction           | Beat its garrison, which means war; or absorb the whole faction (section 9.4) |

The map is complete when every node is owned or is a protectorate.

### 8.3 Cells

Every node of yours has a cell with three add-on slots (a fourth and fifth
from Dev) and one specialization, changeable for coin. Cells produce
without crew, so passive income grows as you expand, while crew jobs stay the
fastest source.

| Specialization | Gives                                                 |
| -------------- | ----------------------------------------------------- |
| Scrappers      | A steady trickle of the node's raw resources          |
| Repair bench   | Faster rebuilds and a second Build-out queue for rigs |
| Stall          | Passive coin and one more run                         |
| Listening post | Data trickle, faster Recon, raid warning              |
| Grow op        | Extra grow beds                                       |

As built in step 4: Scrappers (1 e-waste and 1 runoff every 20 s), Stall (a
coin every 20 s and a run) and Grow op (two beds). Added in 0.11.0: Repair
bench (bots at home rebuilt half again as fast, per bench; no second queue)
and Listening post (a data every 20 s and Recon 10% faster, per post; and a
raid warning, section 9.7). A stash adds half again, a relay a
quarter to each neighboring cell; kits are Build-out jobs. The first set-up is
free, a change costs 200 coin. Dev's `m0dul4r.yaml` adds the fourth add-on
slot; the fifth is not built.

Cell add-ons: tripwire (raid defense), stash (more output), relay (bonus to
neighboring cells).

---

## 9. Factions and relations

### 9.1 Who they are

| Faction          | Who                                                            | Values                       | Offers                                 | Rival            |
| ---------------- | -------------------------------------------------------------- | ---------------------------- | -------------------------------------- | ---------------- |
| The Conglomerate | The company that owns the debt, the grid and most of the wires | Trade volume, kept contracts | Components, market access, best prices | The Commons      |
| The Bureau       | State security, still holding its old networks                 | Bounties, shows of strength  | Payloads, rig blueprints               | The Archivists   |
| The Archivists   | Leakers and hoarders keeping what was online before the crash  | Data and tapes               | Dev tools, rare tech                   | The Bureau       |
| The Commons      | Squatters, mesh networks and independents                      | Supplies, mutual aid         | Crew, basic goods                      | The Conglomerate |

Gangs and rogue bots (left running since the crash) are always hostile and
have no standing.

### 9.2 Standing

Standing runs from −100 to +100 for each faction.

| Rank    | Range       | Opens                                                                     |
| ------- | ----------- | ------------------------------------------------------------------------- |
| Hostile | −100 to −50 | Nothing; they raid you if you share a link                                |
| Wary    | −49 to −10  | Market at poor prices                                                     |
| Neutral | −9 to 24    | Market, contracts, bounties                                               |
| Trusted | 25 to 69    | Crew recruits, blueprints, scavenging rights, passage through their links |
| Allied  | 70 to 100   | Best prices, the capstone, the charter contracts                          |

| Action                            | Effect                                       |
| --------------------------------- | -------------------------------------------- |
| Fencing run, contract, bounty     | Small to medium gain                         |
| Gift of goods they value          | Small gain, with diminishing returns per day |
| Event choices                     | Stated on the choice                         |
| Attacking their node              | Large loss and war                           |
| Gaining standing with their rival | Lose a quarter of what the rival gained      |

**Sides matter:** standing with a faction cannot rise above 69 while you are
Allied with its rival. In each pair you end up with at most one ally.

### 9.3 Capstones

| Faction          | Capstone at Allied                            |
| ---------------- | --------------------------------------------- |
| The Conglomerate | Trade charter: every run pays double          |
| The Bureau       | Black site blueprint: a mainframe variant     |
| The Archivists   | Bot decoder: rogue bot garrisons are weakened |
| The Commons      | Open hiring: the eighth crew slot             |

If a faction is conquered instead, its capstone can drop as a blueprint from its
home garrison, so nothing is locked out of the completion log.

### 9.4 War, peace and absorbing

- **War** starts when you attack a faction's node. Their market closes and
  they raid bordering nodes. It ends by paying tribute or completing a peace
  contract.
- **Conquer:** take all four of their nodes. The home node's garrison is the
  hardest. The faction is gone; crew you already hired from it stay.
- **Absorb:** at Allied, a chain of five charter contracts makes the faction a
  protectorate. Its nodes count as yours for completion, give resource access
  and pay passive income. Standing is then fixed.

A typical run resolves each rival pair by absorbing one and conquering the
other. Conquering all four is also possible.

### 9.5 Contracts

Each faction offers three at a time, refreshed daily or when completed:
deliveries (Fencing), bounties (botnets), scan requests (Recon) and build
requests (Build-out).

### 9.6 Events

- About 40 written events, arriving every 2 to 4 hours of open play.
- They wait in an inbox of up to five; no new ones arrive while it is full.
  They never expire.
- Each has two or three choices, and every choice states its effect up front.
- Samples in appendix B.

### 9.7 As built in step 6

Built on 2026-12-04, with what was decided on the way. Every number is a first
tuning.

- **Meeting a faction:** tracing one of its nodes. From then on it has a
  standing (0 at first), a box in the Factions view (`f`), and its market.
- **Ranks and prices:** sales pay 80% at Wary, 110% at Trusted and 120% at
  Allied; purchases cost 125%, 90% and 80%. Hostile closes the market.
- **Gains:** a run through its market +0.5, a contract +3 (a hand-over or
  scan), +4 (a build), +5 (a bounty) or +8 (a charter), and a gift of ten of
  what it values (Commons meals, Conglomerate chips, Bureau parts, Archivists
  data) +3, +2, +1, +1, then +0.5 in the same day. Every gain costs the rival a
  quarter of it.
- **Contracts:** three offers from each faction at Neutral or better, renewed
  each day of play, or for 50 coin. Hand-overs pay coin per item. Once there is
  an Uplink a quarter of offers are bounties: knock 5 to 15 of a hostile
  offline on a traced node, 25 coin each. One bounty is worked at a time.
  Offers roll their own dice from the seed, so what a faction offers never
  changes a fight.
- **Bounty tokens:** a finished bounty also pays its faction's tokens, one for
  about every five hostiles (5 to 15 pay 1 to 3). Each market sells for tokens
  at one price whatever the rank, as Fencing runs: the Commons 10 meals for 1;
  the Conglomerate a board for 2 or 3 circuits for 1; the Bureau a stack smash
  or a spear phish for 1; the Archivists 80 data for 1.
- **Crew:** two to hire from each faction at Trusted, for 400 (Commons) to
  2,000 coin (Archivists); two more join only through events. The Bunks'
  three still join for free.
- **Capstones,** while Allied or a protectorate: Open hiring (one more job at
  a time), Trade charter (every sale pays double), Black site access (botnets
  take 25% less damage) and Bot decoder (every hostile comes up with a quarter
  less uptime). The Bureau's mainframe and the Archivists' rogue-bot-only
  decoder wait for those rigs and tiers.
- **Charters:** at Allied a fourth offer, for 100 of what the faction values
  (200 for the second, and so on) and 400 coin a step. The fifth makes it a
  protectorate: standing fixed, 5 coin every 20 seconds, its nodes can no
  longer be attacked.
- **War:** sending a botnet at a faction's node (a garrison op against its
  own forces) costs 60 standing and starts a war:
  its market and offers close, and its traced nodes raid yours. Peace costs
  300 coin per tier of its nodes and leaves standing at −40 at best. Taking
  every node it held ends it for good.
- **Raids:** in open play only, a roll every 20 to 40 minutes. A cell next to
  a traced gang, rogue bot or at-war node is hit from that node's tier, and
  gives half its output until a botnet repels it (two waves, a raid op in the
  Botnets view, listed first). Each tripwire on the cell turns half the raids
  away alone; two turn away all. Tripwire kits are a Build-out job at level 19.
- **Events:** 40 written, arriving every 2 to 4 hours of open play into an
  inbox of five (`i`). Each arrives only when the factions it names have been
  met and a crew member it offers has not joined; unseen ones come first. A
  choice that costs what you don't have can't be taken. The inbox is a view
  in the middle column like the others, not a dialog.
- **Faction forces** hold each faction's nodes and raid for it at war, three
  hostiles each, one per defense, tuned to its nodes' tier: the Commons' mesh
  militia (mesh runner, repeater crew, block warden; tier 2), the
  Conglomerate's corporate security (auditor, gatekeeper, security contractor;
  3), the Bureau's state units (field agent, wiretap unit, response team; 4)
  and the Archivists' sysops (indexer, sysop, custodian; 5). A garrison is
  three waves, a raid two. A faction's node offers its garrison even on a tier
  with no gangs. A raid comes from the cell's strongest raiding neighbor, an
  at-war faction's before a gang's of the same tier, so the raid state stays
  a node and a tier. A Commons node is harder than a gang's: three boards
  take it 25 times in 40, two laptops 33, three laptops every time.
- **Raid warnings:** with a Listening post anywhere, the Botnets view names
  the cells a raid could hit once the next roll is under 2 minutes away, and a
  notice sounds as it crosses that mark in open play. Derived from the roll's
  timer, never stored; tripwires can still turn the raid away.
- **Not built yet:** the eighth crew slot as such (Open hiring adds a job slot),
  and scan and build requests that need Recon or Build-out work beyond a
  hand-over.

---

## 10. Progression and pacing

Target timeline for a player who checks in a few times a day:

| When         | Where the player is                                    |
| ------------ | ------------------------------------------------------ |
| 10 minutes   | First room built, second department open               |
| 1 hour       | Second crew slot, first board, first sweep             |
| Days 1 to 3  | Tier 1 well under way, first node claimed, tier 2 open |
| Weeks 1 to 2 | Tiers 2 to 3, first faction at Trusted, second botnet  |
| Month 1      | Tier 4, first faction absorbed or first war            |
| Month 2      | Tier 5, both rival pairs resolved                      |
| Month 3      | Tier 6, the dead net cleared, Root, completion         |

- No prestige or reset.
- A **completion log** tracks items found, masteries, hostiles beaten, nodes,
  events seen and crew hired, as one overall percentage.
- No tutorial screens. The first ten minutes teach by having only one thing
  available at a time.

As built in 0.12.0: the Log view (`l`) lists seven parts, each out of what the
game has so far, and their average as the one percentage: items found (all
but coin), masteries at 99, kinds of hostile beaten, nodes held (yours or a
protectorate's), vaults cleared, events seen and crew. An item is found the
first time any of it arrives; a save from before counts what its lockers held.
The parts grow as content is added, so the percentage can fall with an
update.

---

## 11. Interface

### 11.1 Layout (desktop)

```
+------------------------------------------------------------------------------+
| ZER0DAY   coin 12,480   chips 1,284   burners 96          saved 2:02 PM ✓    |
+--------------+-----------------------------+---------------------------------+
| Scavenging 14| Scavenging           Lv 14  | ┌─────────┬─────────┬─────────┐ |
| Break-ins   6| xp 62,300 / 74,000          | │Elevator │Closet   │Generator│ |
| Lifting     -| pool 31%                    | │   >     │.::.:..: │~~--~~-- │ |
| Hydroponics 4|                             | ├─────────┼─────────┼─────────┤ |
| Cleaning    9| E-waste dump        3.0 s   | │Cleanroom│Workbench│Dev desk │ |
| Hardware    6| [=======>      ]   Ines     | │ ~  ~  ~ │         │> make_  │ |
| Build-out   8| Cable ends          4.5 s   | └─────────┴─────────┴─────────┘ |
| Recon       3| mastery 22    [assign]      |                                 |
| Dev         2| Server scrap        locked  | $ ps                            |
| Fencing     5|                             | ines   E-waste dump  [####....] |
| ------------ |                             | tomas  Bunks II      [#.......] |
| Map          |                             |                                 |
| Botnets      |                             |                                 |
| Factions     |                             |                                 |
| Log          |                             |                                 |
+--------------+-----------------------------+---------------------------------+
| Ines > Scavenging   Tomas > Build-out   (free slot)       |  Inbox (2)       |
+------------------------------------------------------------------------------+
```

- **Left rail:** departments with level and a marker for running jobs, then
  Map, Botnets, Factions and Log.
- **Middle:** the selected department. All information lives here.
- **Right:** the scene, which follows the middle: the floor for a
  department, the map for Map, a botnet for that botnet (decided 2026-11-18, in
  place of tabs). Nothing is shown only in the scene.
- **Bottom:** who is doing what, and the event inbox.
- **Top:** coin, up to four pinned resources, save and sync state. As
  built: coin once there is any, then what the selected view works with.

### 11.2 Phone

The scene sits on top as a strip; the department panel is below; the rail
becomes a drawer.

### 11.3 Conventions

- US spelling, 12-hour clock, metric units, thousands separated by commas.
- Level-ups and finished rooms show as short toasts that clear themselves.
  The offline summary is a panel in the middle column, not a dialog; the only
  dialog is an event the player opened.
- Keyboard: `1` to `0` select departments, `j` and `k` move through the list,
  `Enter` assigns whoever is free and fastest, `x` stops, `p` raises mastery
  from the pool, `b` plants an empty bed, `m` opens the map (`j`, `k` and `Enter` move
  and claim there), `n` opens Botnets (`Enter` sends the botnet to the selected
  target, `x` calls it home), `f` opens Factions, `0` is Fencing, `i` opens
  the inbox, `l` the completion log, `s` turns sound on or
  off, `Esc` backs out, `?` opens help: how the game works, the keys and the
  volumes. Every key is shown next to its action.
- Nothing is left to guess: each department and the map open with one line on
  what they are for and how they work, and the selected job says how it runs.
- With `prefers-reduced-motion` the scene is drawn as still frames; there is no
  setting for it.
- Factions are told apart by their mark as well as color.
- The interface is lsel's `tokens.css`: its variables, its elements, its two
  faces. The app's name is in the title face, as in every lsel app.

---

## 12. Art direction

Text only since the retheme of 2026-12-03, in place of the pixel art ("Deep
Field": a planet, a starfield and a station of sprites) the game began with.

### 12.1 Style rules

- The scene is a screen of characters in the interface's mono face, sized from
  its box: more room shows more around the picture, never larger letters.
- Colors are the interface's own: walls and what is not built in `--muted`,
  names in `--text`, what is yours or moving in the accent, and a terminal
  color (`--term-2` to `--term-6`) per faction. No color outside them.
- Walls and wires are box-drawing characters; everything else is ASCII.
- Nothing is drawn that is not text: no images, no canvas, no icons.

### 12.2 What is made, and how

| Piece      | How                                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------------------- |
| Floor plan | A cell per room, five to a row, each room in its fixed place: its name, its level, and what happens inside      |
| Crew list  | Under the plan where there are lines for it: each crew member's job and its bar, as a process list (`$ ps`)     |
| Node map   | Each node by its holder's mark (`@` yours, `o` unclaimed, `x` gangs, `*` rogue bots, `+ # ^ &` the factions)    |
| Links      | Wires that turn in the channel before the farther column and join where they meet; dashed into what is untraced |
| Botnets    | Bots on the left, hostiles on the right, each with a firewall and an uptime bar, and packets crossing between   |
| Routes     | On the way out and back, the botnet is a packet on a wire from home to the node, hop by hop                     |

### 12.3 What moves on the floor

Every running job shows up, and only running jobs do:

- A runner (`>` out, `<` back) leaves by the freight elevator for a dump or a
  break-in, by the Faraday cage to lift handsets, by the dead drop on a fencing
  run. While they are away a dot stays at the door.
- A project is a bar in the room it builds; when it finishes, the room is lit.
- The cleanroom's fans, sparks at the workbench, the antenna's pings, a prompt
  typing at the dev desk, steam in the grow room while someone cooks.
- Each bed grows from `.` to `Y`, and turns red when it is ready.
- Whoever has no job sleeps in the bunks.
- The uplink shows the bots at home; a botnet out is a packet leaving it, and
  coming back. The rack room shows a mark for every rig built.
- The fifteenth cell of the plan is the stairwell, hatched: nothing is built
  there.
- A box too narrow for the plan with its levels gets smaller letters, and a
  phone's strip shorter names (Lift, Gen, Bench).
- The server closet's lights flicker and the generator hums. This is the one
  decorative motion, which `DESIGN.md` allows inside a game's scene; like all
  scene motion it stops under `prefers-reduced-motion` (section 11.3).

### 12.4 Sound

- Everything is synthesized in code on the Web Audio API: no audio files and no
  framework (`docs/research-sound.md` has the why).
- **Effects** are short, low and soft: tones are sine and triangle under
  400 Hz, low-passed, with no echo (high, thin blips were tried and rejected on
  2026-11-18). A finished job is a soft key clack (a few milliseconds of noise
  whose energy sits under a kilohertz) or, for Hardware and a group beaten, a
  relay's click; a milestone is two low notes. Each is a list of ZzFX
  parameters, tuned by ear in ZzFX's designer. Every step of the build order
  adds the sounds for what it adds. The clacks and clicks (2026-12-04) and
  step 5's three (a group beaten, an op lost, a vault cleared) have not been
  tuned by ear yet.
- **Ambience** is a server room, quiet, and has no notes (rejected on
  2026-11-18): fans (brown noise low-passed and slowly drifting), a faint 60 Hz
  mains hum with two quieter harmonics, and a drive seeking a few times on a
  37-second loop, prime against the fans' 4, so the bed never repeats audibly.
  It is generated in code and has not been checked by ear.
- Sound starts with the first key press or click, as browsers require, and is on
  by default at a low level. `s` mutes everything; effects and ambience have
  their own volumes. The settings are kept per device, not in the save.
- Only what happens live is heard: nothing plays while the tab is hidden, and
  what is caught up on afterwards is silent.
- Sound never draws from the game's seeded generator.

---

## 13. Tone and writing

- Dry and brief. Flavour is a single line, never a paragraph.
- Names are plain working names: chips, the freight elevator, the Bureau,
  Substation 9. Nothing grand, mystical or invented-sounding.
- The game speaks to you, quietly, as the machine in the header does ("hello,
  friend."). You are never a chosen one. You are squatting.
- **Homage, not a copy.** The voice, the title face and the file-style names of
  Dev's tools are Mr. Robot's; the world is the game's own. No name, character,
  company or event from the show appears in the game: the crash is "the crash".
- "zer0day" is written as the show writes its episode files (`zer0-day.avi`).
  The rarest find in the game is a zero-day.

---

## 14. Technical design

### 14.1 Stack

- lsel's `web` template (`STACK.md`): TypeScript, Svelte 5, Vite, Biome, Bun
  for install, run and tests. The scene is text in a `pre`, drawn from a grid of
  characters. No game engine.
- `bun test` for unit tests, Playwright for browser tests.
- Packaged with Nix: the flake provides the dev shell and the package;
  `squares` runs it on twelve behind cloudflared.
- No requests to outside hosts at run time. Fonts are self-hosted.

### 14.2 Structure

```
src/
  sim/       pure, deterministic game logic: state, tick, formulas. No DOM.
  content/   data: items, actions, rooms, rigs, hostiles, the networks,
             factions, crew, events, Dev's tools. Typed, with ids.
  save/      schema, migrations, export/import, local store, sync client.
  web/       the Vite root.
    scene/   the text screen, the floor plan, the node map.
    ui/      Svelte components.
  server/    Bun.serve: the built game, /healthz and the sync API.
tools/       balance simulator.
```

- `sim` knows nothing about rendering. `ui` and `scene` read a snapshot of the
  state and send commands (assign crew, start project, send a botnet).
- Everything in the game is data in `content`. Adding an item means adding a
  record, not code.
- Ids are literal types derived from the content tables, so a reference to a
  record that does not exist fails to compile. Variants (job kinds, node
  owners, event effects) are discriminated unions handled exhaustively. Saves and imports are parsed and
  validated at the boundary with Valibot.

### 14.3 Tick and offline catch-up

- `tick(state, 200 ms)` is the only function that advances the game.
- The interface updates text about five times a second and the scene about
  eight.
- On load, missed time (up to 24 hours) is run through the same tick in chunks
  that yield to the browser, behind a progress bar, then summarized.
- A second tab opens read-only.

### 14.4 Saves

- One versioned document with a migration per version. The retheme started the
  format over at version 1 under the game's new name: saves of the station game
  are not read. Version 2 added botnets, which a version 1 save is read as
  having none of. Version 3 added factions, contracts, the inbox and raids,
  read as none met and nothing waiting. Version 4 added the completion log's
  items found and hostiles beaten.
- Autosave to the browser every 30 seconds, after every command, on milestones
  (a room, an unlock, a recruit, a node, a level) and when the page is put
  away. Never during catch-up.
- Export and import as a text string: `zer0day:` and the document in
  base64. Importing replaces the game after showing its play time and date.
- A save that cannot be read is moved aside (`zer0day.save.unreadable`,
  then `.2`, `.3` and so on),
  never overwritten, and a new game starts with a notice.
- One tab runs the game (a Web Lock); another shows it read-only and takes over
  when the first closes.
- On load, up to 24 hours away is caught up on behind a progress bar, then
  summed up in a "While you were away" panel. So is a gap of over an hour while
  the page stayed open (a sleeping laptop), and a hidden tab that comes back
  after a minute or more gets the summary of what happened meanwhile.

### 14.5 Sync

- Part of the one `Bun.serve` process that serves the game. Saves are rows in
  `bun:sqlite` in the service's state directory, backed up by `squares`.
- No accounts. The game generates a **save key**; entering it on another device
  links that device. The key is the only credential.
- `GET` and `PUT` on `/save/<key id>`, with a revision counter. If the server's
  revision is newer than the one the client started from, the client shows both
  saves (play time and last saved) and asks which to keep. Nothing is merged.
- Limits on save size and request rate.
- The game works fully without the service; sync state is shown in the top bar.

As built:

- The key is 24 random bytes in base64url and travels only in the
  `Authorization` header; the address carries its SHA-256, which is all the
  service stores.
- The service validates every save it is sent with the game's own schema, and
  refuses bodies over 128 KB. Requests: 30 a minute per save and 120 a minute
  per address (`CF-Connecting-IP` from the tunnel).
- A device sends its save every 5 minutes while open and when the page is put
  away. On load, a device whose save has not moved since it last synced takes a
  newer synced save without asking; otherwise it asks. A save sent as the page
  closes gets no answer, so on its next load the device asks the service
  whether it arrived; the service remembers the last 20 saves it stored.
- Saves, sync and the key are in the Saves panel (`o`).

### 14.6 Tests

- Tests call the sim as the game does and assert on resulting state: a job
  yields the stated output, a level unlocks the stated item, a save round-trips.
- Determinism: the same seed and commands always give the same state.
- Offline equivalence: catching up N hours equals ticking live for N hours.
- The scene is text, so its tests assert the screen's lines as written.
- Playwright loads the built game in Chromium, Firefox and WebKit.

### 14.7 Balance simulator

A headless tool that plays the game with a simple policy for a given number of
days and reports when each milestone in section 10 is reached. This is how the
three-month target is checked without three months of play.

As built (`src/sim/simulator.ts`, with the crew in `policy.ts`, the botnets
in `fleet.ts` and the factions in `diplomacy.ts`; `bun run balance [days]
[seed] [daily]`, the third argument printing a line a day): every 10 seconds
of game time, and every minute once there is a second botnet, the policy:

- picks the cheapest room, tool or wanted rig it can start and whose inputs
  the crew can make, and puts the crew on the jobs that make what it lacks (a
  few steps back); when a department level locks the next project, one crew
  member works that department's best-paying job, and idle crew gather;
- makes patches and a payload and defense of each type for every slot, and
  fits each botnet for its next op against what the target leans on (`edge`);
- adds bots up to Command's slots, each botnet keeping to two rig classes,
  three of each (boards and laptops, towers and racks, clusters and
  mainframes), as a bot can't be taken out again;
- sends a botnet to a raid, a garrison or a vault when six tries on a copy of
  the game win three, and otherwise sweeps the hardest node its rigs match,
  calling the sweep home every 10 minutes to ask again;
- traces, claims and sets up nodes as Scrappers, and installs cell kits;
- works one faction of each rival pair, the Conglomerate and the Bureau: five
  gifts, three contracts and a charter a day; hires crew for empty job slots;
  and takes a rival's node only when nothing is left to trace and the node
  hides more of the map.

It plays without a break, as a game left open would. On seed 7, against the
targets of section 10: the first hours as tuned before (Workbench I first and
cheap; Antenna, Uplink, Rack room and the board at Build-out 3 to 7; implants
and cell kits at 18 and up), then this policy on 0.19.0's numbers, then with
Uplink III at Build-out 68, Uplink V at 93, Rack room III, IV and V at 80, 89
and 93, and the tower, rack, cluster and mainframe at 81, 90, 94 and 95:

| Milestone              | Target     | First hours | 0.19.0 | Tuned  |
| ---------------------- | ---------- | ----------- | ------ | ------ |
| First room             | 10 minutes | 0:10        | 0:10   | 0:10   |
| Second department      | 10 minutes | 0:10        | 0:10   | 0:10   |
| Second crew slot       | 1 hour     | 0:40        | 0:40   | 0:40   |
| First board            | 1 hour     | 1:13        | 1:13   | 1:13   |
| First sweep            | 1 hour     | 1:19        | 1:19   | 1:19   |
| First node claimed     | Days 1-3   | 2:26        | 2:26   | 2:26   |
| Tier 2 open            | Days 1-3   | 7:30        | 7:13   | 7:13   |
| First faction Trusted  | Weeks 1-2  | 7:30        | 7:13   | 7:13   |
| First vault            |            |             | 7:20   | 7:20   |
| Tier 3 open            | Weeks 1-2  |             | 9:27   | 9:27   |
| Tier 4 open            | Month 1    |             | Day 2  | Day 2  |
| Second botnet          | Weeks 1-2  |             | Day 2  | Day 8  |
| First faction absorbed | Month 1    |             | Day 38 | Day 23 |
| Tier 5 open            | Month 2    |             | Day 3  | Day 59 |
| Tier 6 open            | Month 3    |             | Day 6  | Day 84 |
| Root cleared           | Month 3    |             | Day 6  | Day 84 |

Seed 99 lands within three days of these from tier 5 on (days 57, 81 and
81). The rig classes now pace tier 5, tier 6 and Root, each a few days after
its rig: Build-out climbs about a level every five days at the top of its
curve. Tier 3 and 4 still open on the first two days, as the Conglomerate and
the Bureau come to trust the policy within a day of their nodes being traced,
and a gang node next to theirs falls to boards and laptops. A 90-day run
takes about five seconds a simulated day, nearly all of it in `tick`.
`simulator.test.ts` pins the first day's minutes, so a change to the numbers
shows.

---

## 15. Build order

Each step ends with something playable. Steps 0 to 4 were built as the station
game and rethemed in place. Step 5 was built on 2026-12-04 at tier 1 (section
7.7), and step 6 the same day (section 9.7).

| Step | Contents                                                                                                                        |
| ---- | ------------------------------------------------------------------------------------------------------------------------------- |
| 0    | Project from lsel's `web` template, tick loop, one job (Scavenging e-waste), the floor scene                                    |
| 1    | Save format, local saves, export and import, offline catch-up and summary, sync API, the app's entry in `squares`, first deploy |
| 2    | Crew slots, Cleaning, Build-out with rooms appearing in the scene, mastery                                                      |
| 3    | Hardware, Break-ins, Hydroponics and meals, Lifting, Recon, Dev                                                                 |
| 4    | Node map, implants, cells, Fencing and coin                                                                                     |
| 5    | Rigs, botnets, fights, sweeps, garrisons, vaults, the botnet scene                                                              |
| 6    | Factions: standing, contracts, bounties, recruits, events, war, raids, absorbing                                                |
| 7    | Content filled out to tier 6, balance pass with the simulator, completion log, phone layout, polish                             |

---

## 16. Confirmed defaults

These were decided without a question and confirmed on 2026-11-18.

1. Sound is on by default at a low level, synthesized in code (changed from "no sound" on 2026-11-18).
2. Rooms have fixed positions; the player does not place them.
3. A per-item storage limit set by the Lockers (changed 2026-11-19), and no power system.
4. Botnets do not use crew slots and have no named operators.
5. Offline cap of 24 hours; fights continue offline; raids and new events do not.
6. Meals give a speed buff and nothing is lost without them.
7. Level cap 99; six tiers at levels 1, 15, 30, 45, 60, 75.
8. 36 nodes, 12 vaults, about 24 crew, about 40 events, about 60 Dev tools.
9. Keyboard shortcuts as in section 11.3.
10. US spelling and a 12-hour clock, with metric units (lsel's rule).
11. Sync is part of the game's own `Bun.serve` process with saves in `bun:sqlite`, and the save key is the only credential.
12. No prestige, no tutorial screens.

---

## Appendix A: sample crew

| Name          | From               | Specialty                               |
| ------------- | ------------------ | --------------------------------------- |
| Ines Duarte   | Commons            | Scavenging speed +10%                   |
| Tomas Greer   | Commons            | Build-out speed +10%                    |
| Bea Lindqvist | Commons            | Hydroponics yield +15%                  |
| Sam Oyelaran  | Commons            | Break-ins: better loot rolls            |
| Yusra Haddad  | Conglomerate       | Fencing prices +8%                      |
| Dev Malhotra  | Conglomerate       | Hardware: +5% chance of a double        |
| Carla Voss    | Conglomerate       | Cleaning speed +10%                     |
| Jun Sato      | Bureau             | Build-out: rigs 15% faster              |
| Marek Bilal   | Bureau             | Hardware: payloads 15% faster           |
| Ruth Adeyemi  | Archivists         | Dev speed +10%                          |
| Leo Fontaine  | Archivists         | Recon data +15%                         |
| Nadia Khoury  | Archivists         | Break-ins: tape chance doubled          |
| Olu Bright    | None (event)       | Lifting yield +15%                      |
| Pat Hollis    | None (event)       | Scavenging: sealed drive chance doubled |
| Kit Moreno    | None (bounty shop) | Cleaning: +5% chance to keep input      |
| Ana Petrov    | None (start)       | Generalist: +3% to everything           |

## Appendix B: sample events

| Event                                                                       | Choices                                                                                                                                 |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Outage.** A Conglomerate relay near you has lost power.                   | Bring it back up: Conglomerate +6, one crew member busy for 30 minutes. Strip it: chips and parts, Conglomerate −10. Leave it: nothing. |
| **Asylum.** A Bureau analyst asks to stay.                                  | Take her in: gain crew member Jun Sato, Bureau −8. Send her back: Bureau +5.                                                            |
| **Short harvest.** The Commons is low on food.                              | Send 200 meals: Commons +8. Sell them at double price: coin, Commons −4, Conglomerate +2. Decline: nothing.                             |
| **Reading room.** The Archivists want to copy your scan logs.               | Share: Archivists +6, lose 100 data. Sell: coin, Archivists +2. Refuse: Bureau +2.                                                      |
| **Toll.** A gang wants payment for a link.                                  | Pay: coin lost, no raids from that node for a day. Refuse: a raid starts.                                                               |
| **Stray signal.** A bot that went quiet in the crash is transmitting again. | Recover it: a tape. Report it to the Bureau: Bureau +5. Report it to the Archivists: Archivists +5.                                     |
