// A grid of characters with a tone each: what the scene is drawn on.

/** A cell's color: the interface's greys, the accent for what is yours or moving, and a terminal color per faction. */
export type Tone =
  | "dim"
  | "sub"
  | "text"
  | "accent"
  | "green"
  | "yellow"
  | "blue"
  | "magenta"
  | "cyan";

/** Characters of one tone side by side. */
export type Run = { readonly text: string; readonly tone: Tone };

export type Screen = {
  readonly cols: number;
  readonly rows: number;
  /** Writes text from a cell rightward; what falls outside the grid is dropped. */
  put(x: number, y: number, text: string, tone?: Tone): void;
  /** Each row as plain text, without the spaces at its end. */
  text(): string[];
  /** Each row as runs of one tone, for whoever colors it. */
  runs(): Run[][];
};

export function screen(cols: number, rows: number): Screen {
  const chars = Array.from({ length: rows }, () => Array<string>(cols).fill(" "));
  const tones = Array.from({ length: rows }, () => Array<Tone>(cols).fill("dim"));
  return {
    cols,
    rows,
    put(x, y, text, tone = "text") {
      const line = chars[y];
      const toneLine = tones[y];
      if (line === undefined || toneLine === undefined) return;
      [...text].forEach((char, i) => {
        const at = x + i;
        if (at < 0 || at >= cols) return;
        line[at] = char;
        toneLine[at] = tone;
      });
    },
    text: () => chars.map((line) => line.join("").trimEnd()),
    runs: () =>
      chars.map((line, y) => {
        const runs: { text: string; tone: Tone }[] = [];
        line.forEach((char, x) => {
          // a space has no color, so it joins whatever run it follows
          const tone = char === " " ? (runs.at(-1)?.tone ?? "dim") : (tones[y]?.[x] ?? "dim");
          const last = runs.at(-1);
          if (last !== undefined && last.tone === tone) last.text += char;
          else runs.push({ text: char, tone });
        });
        return runs;
      }),
  };
}

/** A fixed number from 0 to under 1 for two whole numbers: the scene's flicker, which never touches the game's generator. */
export function flicker(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}
