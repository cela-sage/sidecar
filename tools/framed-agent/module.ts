import { join } from "node:path";
import { addServerTemplate, addTypeTemplate, defineNuxtModule } from "@nuxt/kit";
import { build } from "esbuild";

export default defineNuxtModule({
  meta: { name: "framed-agent" },
  setup: (_, nuxt) => {
    addServerTemplate({
      filename: "#framed-agent",
      getContents: async () => {
        const out = await build({
          bundle: true,
          entryPoints: [join(nuxt.options.rootDir, "lib", "web", "page", "framed.ts")],
          format: "iife",
          platform: "browser",
          target: "chrome120",
          write: false,
        });
        return `export default ${JSON.stringify(out.outputFiles[0]?.text ?? "")};`;
      },
    });
    addTypeTemplate(
      {
        filename: "types/framed-agent.d.ts",
        getContents: () => 'declare module "#framed-agent" {\n  const source: string;\n  export default source;\n}\n',
      },
      { nitro: true, nuxt: true },
    );
  },
});
