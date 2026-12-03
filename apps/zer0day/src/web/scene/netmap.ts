// Draws the node map: what is traced, who holds each node, the links between and the selection.

import type { Owner } from "../../content/factions.ts";
import { mapOf, type NetNode, type NodeId } from "../../sim/map.ts";
import { ownerOf } from "../../sim/rules.ts";
import type { Snapshot } from "../../sim/state.ts";
import type { Screen, Tone } from "./screen.ts";

/** Each holder's mark and color on the map. The mark tells them apart too, so color is never the only cue. */
export const OWNER_MARKS: Readonly<Record<Owner, { readonly mark: string; readonly tone: Tone }>> =
  {
    you: { mark: "@", tone: "accent" },
    none: { mark: "o", tone: "text" },
    gangs: { mark: "x", tone: "yellow" },
    bots: { mark: "*", tone: "sub" },
    commons: { mark: "+", tone: "green" },
    conglomerate: { mark: "#", tone: "blue" },
    bureau: { mark: "^", tone: "magenta" },
    archivists: { mark: "&", tone: "cyan" },
  };

// a node known of but not traced
const FOG = "?";
// the map's own units between two columns and two rows of nodes
const COLUMN = 26;
const ROW = 20;
// characters a name needs beside its mark
const LABEL = 10;
// how far left of a column's nodes its links turn: past the farthest a node strays from its column
const CHANNEL = 3;

// a wire by the sides it leaves a cell through: up 1, right 2, down 4, left 8
const WIRES = " │─└││┌├─┘─┴┐┤┬┼";
const UP = 1;
const RIGHT = 2;
const DOWN = 4;
const LEFT = 8;

export type MapFrame = {
  readonly state: Snapshot;
  readonly selected: NodeId;
  readonly timeMs: number;
  /** Reduced motion: the selection's brackets hold still. */
  readonly still: boolean;
};

type Point = { readonly x: number; readonly y: number };

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));

/** The cells of a link drawn as a wire: along the row, down the channel `turn`, along the row again. */
function wire(from: Point, to: Point, turn: number): Point[] {
  const cells: Point[] = [];
  const walk = (x: number, y: number) => {
    let at = cells.at(-1) ?? from;
    while (at.x !== x || at.y !== y) {
      at = { x: at.x + Math.sign(x - at.x), y: at.y + Math.sign(y - at.y) };
      cells.push(at);
    }
  };
  walk(turn, from.y);
  walk(turn, to.y);
  walk(to.x, to.y);
  return [from, ...cells];
}

/** Draws the map on a screen, framed on what is known, or on the selection where that does not fit. */
export function drawMap(screen: Screen, { state, selected, timeMs, still }: MapFrame): void {
  const map = mapOf(state.seed);
  const shown = map.nodes.filter((node) => state.revealed.includes(node.id));
  const fog = map.nodes.filter(
    (node) =>
      !state.revealed.includes(node.id) && node.links.some((l) => state.revealed.includes(l)),
  );
  const known = [...shown, ...fog];
  const xs = known.map((node) => node.x / COLUMN);
  const ys = known.map((node) => node.y / ROW);
  const wide = Math.max(...xs) - Math.min(...xs);
  const tall = Math.max(...ys) - Math.min(...ys);
  const stepX = clamp(Math.floor((screen.cols - LABEL) / Math.max(wide, 1)), 6, 14);
  const stepY = clamp(Math.floor((screen.rows - 1) / Math.max(tall, 1)), 2, 4);
  const named = stepX >= LABEL;
  const fits = wide * stepX + (named ? LABEL : 3) <= screen.cols && tall * stepY < screen.rows;
  const at = map.nodes[selected];
  const center =
    fits || at === undefined
      ? {
          x: ((Math.min(...xs) + Math.max(...xs)) / 2) * stepX + (named ? LABEL / 2 - 1 : 0),
          y: ((Math.min(...ys) + Math.max(...ys)) / 2) * stepY,
        }
      : { x: (at.x / COLUMN) * stepX, y: (at.y / ROW) * stepY };
  const column = (x: number) => Math.round((x / COLUMN) * stepX - center.x) + (screen.cols >> 1);
  const place = (node: NetNode): Point => ({
    x: column(node.x),
    y: Math.round((node.y / ROW) * stepY - center.y) + (screen.rows >> 1),
  });

  // links are wires that turn in the channel before the farther column; where wires meet they join
  const sides = new Map<string, { x: number; y: number; sides: number; traced: boolean }>();
  for (const a of shown) {
    for (const id of a.links) {
      const b = map.nodes[id];
      if (b === undefined) continue;
      const traced = state.revealed.includes(b.id);
      if (traced && b.id < a.id) continue;
      const [near, far] = a.x <= b.x ? [a, b] : [b, a];
      const sameColumn = Math.round(near.x / COLUMN) === Math.round(far.x / COLUMN);
      const turn = sameColumn
        ? place(near).x
        : column(Math.round(far.x / COLUMN) * COLUMN) - CHANNEL;
      const cells = wire(place(near), place(far), turn);
      cells.forEach((cell, i) => {
        const before = cells[i - 1];
        const after = cells[i + 1];
        // the ends are the nodes themselves
        if (before === undefined || after === undefined) return;
        let through = 0;
        for (const other of [before, after]) {
          if (other.y < cell.y) through |= UP;
          if (other.x > cell.x) through |= RIGHT;
          if (other.y > cell.y) through |= DOWN;
          if (other.x < cell.x) through |= LEFT;
        }
        const key = `${cell.x},${cell.y}`;
        const seen = sides.get(key);
        sides.set(key, {
          ...cell,
          sides: (seen?.sides ?? 0) | through,
          traced: (seen?.traced ?? false) || traced,
        });
      });
    }
  }
  for (const cell of sides.values()) {
    // a link into fog is dashed where it runs alone
    const dashed = cell.traced ? undefined : { 5: "┆", 10: "┄" }[cell.sides];
    screen.put(cell.x, cell.y, dashed ?? WIRES[cell.sides] ?? " ", "dim");
  }

  for (const node of fog) {
    const { x, y } = place(node);
    screen.put(x, y, FOG, "dim");
  }
  for (const node of shown) {
    const { x, y } = place(node);
    const { mark, tone } = OWNER_MARKS[ownerOf(state, node.id)];
    // names show only where every node has the width for its own
    if (named) screen.put(x + 1, y, ` ${node.name} `, "sub");
    screen.put(x - 1, y, " ");
    screen.put(x, y, mark, tone);
  }

  // the selection's brackets blink, unless motion is reduced
  if (at !== undefined && (still || Math.floor(timeMs / 500) % 2 === 0)) {
    const { x, y } = place(at);
    screen.put(x - 1, y, "[", "text");
    screen.put(x + 1, y, "]", "text");
  }
}
