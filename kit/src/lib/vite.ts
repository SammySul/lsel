// Every app's Vite plugins: lselSvelte() compiles its components, lselFonts() inlines the title face and preloads the rest from the page's head.

import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import type { Plugin } from "vite";

const REPO = fileURLToPath(new URL("../../..", import.meta.url));

/** Svelte with class names hashed from paths relative to the repo: the default hashes a kit file's absolute path, and a Mac's Nix build runs in a random directory. */
export function lselSvelte(): Plugin[] {
  return svelte({ compilerOptions: { rootDir: REPO } });
}

/** Every app's vite.config: without it a font starts loading only once the CSS is in, too late for a first visit. */
export function lselFonts(): Plugin {
  return {
    name: "lsel-fonts",
    apply: "build",
    // the app's name can't miss start()'s wait and show in a fallback face: 13 KB, so it comes inside the CSS
    config: () => ({
      build: {
        assetsInlineLimit: (file: string) => (file.endsWith("mrrobot.woff2") ? true : undefined),
      },
    }),
    transformIndexHtml: {
      order: "post",
      handler: (_html, ctx) =>
        Object.keys(ctx.bundle ?? {})
          .filter((file) => file.endsWith(".woff2"))
          .map((file) => ({
            tag: "link",
            // a font is fetched in CORS mode, so its preload must be too, or the browser fetches it twice
            attrs: {
              rel: "preload",
              href: `/${file}`,
              as: "font",
              type: "font/woff2",
              crossorigin: "",
            },
            injectTo: "head-prepend" as const,
          })),
    },
  };
}
