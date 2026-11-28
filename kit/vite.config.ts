// The playground: every component in every state, for a look and for the e2e test.

import { defineConfig } from "vite";
import { lselFonts, lselSvelte } from "./src/lib/vite.ts";

export default defineConfig({
  root: "playground",
  plugins: [lselSvelte(), lselFonts()],
  build: { outDir: "../playground-dist", emptyOutDir: true },
});
