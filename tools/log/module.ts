import { globSync, readFileSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { addServerTemplate, addTypeTemplate, defineNuxtModule } from "@nuxt/kit";
import z from "zod";
import { Env } from "../../lib/env.ts";
import { Git } from "../../lib/git.ts";
import { Json } from "../../lib/json.ts";
import { LogSourceMap } from "./source-map.ts";

const Manifest = z.object({ version: z.string() });

// A restart builds a copy of HEAD with no .git, and its build names the commit instead.
const commitOf = (repo: string): string | undefined =>
  Env.build.commit ?? Git.askSync(repo, "rev-parse", "--short", "HEAD");

/**
 * Gives the log what it needs from a build: which one it is, and where each line of it is written. The window's maps
 * move out of what the server hands out, before Nitro lists those files.
 */
export default defineNuxtModule({
  meta: { name: "log" },
  setup: (_, nuxt) => {
    const repo = nuxt.options.rootDir;
    addServerTemplate({
      filename: "#sidecar-build",
      getContents: () => {
        const { version } = Json.parse(Manifest, readFileSync(join(repo, "package.json"), "utf8")) ?? {};
        return `export default ${JSON.stringify({ commit: commitOf(repo), sidecar: version })};`;
      },
    });
    addTypeTemplate(
      {
        filename: "types/sidecar-build.d.ts",
        getContents: () =>
          'declare module "#sidecar-build" {\n  const build: { commit?: string; sidecar?: string };\n  export default build;\n}\n',
      },
      { nitro: true, nuxt: true },
    );
    if (nuxt.options.dev) return;

    nuxt.hook("nitro:build:public-assets", ({ options: { output } }) => {
      for (const from of globSync(join(output.publicDir, "_nuxt", "*.map"))) {
        LogSourceMap.trim({ from, repo, to: join(output.dir, "maps", basename(from)) });
        rmSync(from);
      }
    });
    nuxt.hook("nitro:init", (nitro) => {
      nitro.hooks.hook("compiled", () => {
        const maps = globSync(join(nitro.options.output.serverDir, "**", "*.map"), {
          exclude: (name) => name === "node_modules",
        });
        for (const map of maps) LogSourceMap.trim({ from: map, repo, to: map });
      });
    });
  },
});
