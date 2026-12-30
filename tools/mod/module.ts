import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { addServerTemplate, addTypeTemplate, defineNuxtModule } from "@nuxt/kit";
import { build } from "esbuild";
import z from "zod";
import { Json } from "../../lib/json.ts";

const Manifest = z.object({ hooks: z.unknown(), modules: z.array(z.string()) });

// Hashed as a minified bundle, so a comment or a move of a file changes nothing, with the tools the server hands the mod.
const fingerprintOf = async (root: string): Promise<string> => {
  const hooks = join(root, "hooks");
  const manifest = Json.parse(Manifest, readFileSync(join(hooks, "hooks.json"), "utf8"));
  if (!manifest) throw new Error("hooks/hooks.json names no modules");
  const out = await build({
    bundle: true,
    entryPoints: [...manifest.modules.map((path) => join(hooks, path)), join(root, "shared/utils/tool/index.ts")],
    format: "esm",
    legalComments: "none",
    minify: true,
    outdir: hooks,
    packages: "external",
    write: false,
  });
  const hash = createHash("sha256").update(JSON.stringify(manifest.hooks ?? {}));
  for (const { contents } of out.outputFiles) hash.update(contents);
  return hash.digest("hex");
};

export default defineNuxtModule({
  meta: { name: "mod-fingerprint" },
  setup: (_, nuxt) => {
    addServerTemplate({
      filename: "#mod-fingerprint",
      getContents: async () => `export default ${JSON.stringify(await fingerprintOf(nuxt.options.rootDir))};`,
    });
    addTypeTemplate(
      {
        filename: "types/mod-fingerprint.d.ts",
        getContents: () =>
          'declare module "#mod-fingerprint" {\n  const fingerprint: string;\n  export default fingerprint;\n}\n',
      },
      { nitro: true, nuxt: true },
    );
  },
});
