import { join } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { build as bundle } from "vite";
import tailwindAutoReference from "vite-plugin-vue-tailwind-auto-reference";

const PAGE = fileURLToPath(new URL("move-in", import.meta.url));
const STYLE = fileURLToPath(new URL("../app/assets/css/main.css", import.meta.url));

// Built apart from the Nuxt app, because it opens before any server runs.
const build = async (dist: string): Promise<void> => {
  await bundle({
    base: "./",
    build: { emptyOutDir: true, outDir: join(dist, "move-in"), target: "chrome146" },
    configFile: false,
    logLevel: "warn",
    plugins: [tailwindAutoReference([STYLE]), tailwindcss(), vue()],
    root: PAGE,
  });
};

export const MoveInPage = { build };
