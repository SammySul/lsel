// What a tick or a command made happen, for the UI and sound to show.

import type { ActionId } from "../content/actions.ts";
import type { CrewId } from "../content/crew.ts";
import type { CropId } from "../content/crops.ts";
import type { DepartmentId } from "../content/departments.ts";
import type { RoomId } from "../content/rooms.ts";
import type { UnlockId } from "../content/unlocks.ts";
import type { NodeId } from "./map.ts";

/** What a tick or a command made happen, for whoever shows or sounds it. The state never depends on these. */
export type GameEvent =
  | { readonly kind: "job-started"; readonly crew: CrewId; readonly action: ActionId }
  | { readonly kind: "job-stopped"; readonly crew: CrewId }
  | { readonly kind: "job-waiting"; readonly crew: CrewId; readonly action: ActionId }
  | { readonly kind: "action-done"; readonly crew: CrewId; readonly action: ActionId }
  | { readonly kind: "level-up"; readonly department: DepartmentId; readonly level: number }
  | { readonly kind: "mastery-step"; readonly action: ActionId; readonly level: number }
  | { readonly kind: "room-built"; readonly room: RoomId; readonly level: number }
  | { readonly kind: "unlocked"; readonly unlock: UnlockId }
  | { readonly kind: "crew-joined"; readonly crew: CrewId }
  | { readonly kind: "planted"; readonly bed: number; readonly crop: CropId }
  | { readonly kind: "harvested"; readonly bed: number; readonly crop: CropId }
  | { readonly kind: "node-revealed"; readonly node: NodeId }
  | { readonly kind: "node-claimed"; readonly node: NodeId }
  | { readonly kind: "cell-changed"; readonly node: NodeId };

export const NO_EVENTS: readonly GameEvent[] = [];
