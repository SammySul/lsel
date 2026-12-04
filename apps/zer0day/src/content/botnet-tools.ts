// Dev's botnet branch: tools listed once there is an Uplink, each changing how botnets or cells work.

import type { Action } from "./action.ts";
import { tool } from "./projects.ts";
import { UNLOCKS, type UnlockId } from "./unlocks.ts";

const botnetTool = (unlock: UnlockId, level: number, minutes: number, data: number) =>
  tool({ unlock, name: UNLOCKS[unlock].name, level, minutes, data, room: "uplink" });

export const BOTNET_TOOLS = {
  hotfix: botnetTool("hotfix", 10, 15, 150),
  "route-table": botnetTool("route-table", 14, 20, 200),
  "flood-gate": botnetTool("flood-gate", 18, 25, 300),
  shellcode: botnetTool("shellcode", 18, 25, 300),
  "bait-kit": botnetTool("bait-kit", 18, 25, 300),
  reimage: botnetTool("reimage", 24, 30, 400),
  iptables: botnetTool("iptables", 32, 40, 600),
  modular: botnetTool("modular", 40, 50, 800),
} as const satisfies Record<string, Action>;
