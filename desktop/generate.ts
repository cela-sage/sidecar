import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = dirname(fileURLToPath(import.meta.url));

// The comment agent, bundled to one script with no imports so the webview preload can inject it inline into the page.
export const generate = async (): Promise<void> => {
  const out = await build({
    bundle: true,
    entryPoints: [join(root, "..", "lib", "web", "page", "agent.ts")],
    format: "esm",
    platform: "browser",
    target: "chrome120",
    write: false,
  });
  mkdirSync(join(root, "src", "generated"), { recursive: true });
  writeFileSync(
    join(root, "src", "generated", "agent.ts"),
    `export const agentSource = ${JSON.stringify(out.outputFiles[0]?.text ?? "")};\n`,
  );
};

if (import.meta.main) await generate();
