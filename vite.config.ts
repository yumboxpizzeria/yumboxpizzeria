import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Pages people land on from ads and search. Their code ships in the main bundle so the HTML
 * preloads it all at once. Other pages (checkout, contact, legal, tracking) stay split and are
 * preloaded when a link to them is touched, so the first screen runs less JavaScript.
 */
const LANDING_ROUTES = new Set<string>(["__root__", "/", "/menu", "/deals", "/deal/$slug"]);

export default defineConfig(({ command }) => ({
  server: {
    watch: {
      ignored: ["**/.output/**", "**/.nitro/**", "**/dist/**"],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@tanstack/query-core",
    ],
  },
  plugins: [
    tsconfigPaths({ projects: ["./tsconfig.json"] }),
    tailwindcss(),
    tanstackStart({
      server: { entry: "server" },
      router: {
        codeSplittingOptions: {
          // Landing pages are not split: splitting made phones fetch the page code only after
          // the main bundle had run (a request "waterfall"), delaying working buttons by
          // seconds on mobile data. Everything else (incl. POS/admin) stays split.
          splitBehavior: ({ routeId }) => (LANDING_ROUTES.has(routeId) ? [] : undefined),
        },
      },
    }),
    viteReact(),
    command === "build" &&
      nitro({
        // Run server rendering in Singapore, next to the Supabase database (ap-southeast-1),
        // instead of Vercel's default US East. Ignored by non-Vercel builds.
        vercel: { functions: { regions: ["sin1"] } },
      }),
  ].filter(Boolean),
}));
