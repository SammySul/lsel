// Vite for the game.

import { lselFonts, lselSvelte } from "@sammysul/lsel/vite";
import { defineConfig } from "vite";

export default defineConfig({
  root: "src/web",
  plugins: [lselSvelte(), lselFonts()],
  build: { outDir: "../../dist", emptyOutDir: true },
});
