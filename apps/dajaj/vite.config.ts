// Vite for the web app, with /api proxied to the server in dev.

import { lselFonts, lselSvelte } from "@sammysul/lsel/vite";
import { defineConfig } from "vite";
import { PORT } from "./src/server/config.ts";

export default defineConfig({
  root: "src/web",
  plugins: [lselSvelte(), lselFonts()],
  build: { outDir: "../../dist", emptyOutDir: true },
  // `bun run dev` beside a running server (`bun src/server/main.ts`)
  server: { proxy: { "/api": `http://127.0.0.1:${PORT}` } },
});
