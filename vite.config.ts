import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, type Plugin } from "vite";

/** Inject hashed build assets into the service worker precache list. */
function precacheBuiltAssets(): Plugin {
  return {
    name: "precache-built-assets",
    closeBundle() {
      const dist = join(process.cwd(), "dist");
      const swPath = join(dist, "sw.js");
      const assets = readdirSync(join(dist, "assets"))
        .filter((name) => !name.endsWith(".map"))
        .sort()
        .map((name) => `./assets/${name}`);
      const precache = [
        "./",
        "./index.html",
        "./manifest.webmanifest",
        "./icons/icon.svg",
        "./icons/icon-192.png",
        "./icons/icon-512.png",
        "./icons/apple-touch-icon.png",
        ...assets,
      ];
      const source = readFileSync(swPath, "utf8");
      const next = source.replace(/const PRECACHE = \[[\s\S]*?\];/, `const PRECACHE = ${JSON.stringify(precache, null, 2)};`);
      if (next === source) {
        throw new Error("Could not inject service worker precache list");
      }
      writeFileSync(swPath, next);
    },
  };
}

export default defineConfig({
  // Relative asset URLs work at domain root and under GitHub Pages /vintage-metronome/.
  base: "./",
  plugins: [precacheBuiltAssets()],
  server: {
    host: "0.0.0.0",
    port: 4173,
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
  },
  build: {
    target: "es2018",
    assetsInlineLimit: 0,
  },
});
