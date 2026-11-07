import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import z from "zod";
import { DesktopApp } from "./desktop.ts";
import { Desktop } from "../lib/sidecar/desktop.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const STAGE = join(DIST, "sidecar");
const SOURCES = [".claude-plugin", "LICENSE", "agents", "hooks", "lib", "rules", "shared", "types"];

// Node strips types only from a .ts file, so a package runs the bundle with the Node it carries.
const LAUNCHER = `#!/bin/sh
case $0 in */*) here=\${0%/*} ;; *) here=. ;; esac
exec "$here/../node" "$here/sidecar.mjs" "$@"
`;

const { version } = z.object({ version: z.string() }).parse(JSON.parse(readFileSync(join(ROOT, ".claude-plugin", "plugin.json"), "utf8")));

// The desktop build runs the Nuxt build too, so .output is fresh once it returns.
const app = await DesktopApp.built();
if (!app) process.exit(1);

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(STAGE, "bin"), { recursive: true });
mkdirSync(join(STAGE, "desktop"), { recursive: true });
execFileSync("cp", ["-R", app, join(STAGE, "desktop", `${Desktop.name}.app`)]);
for (const source of SOURCES) if (existsSync(join(ROOT, source))) cpSync(join(ROOT, source), join(STAGE, source), { recursive: true });
cpSync(join(ROOT, ".output"), join(STAGE, ".output"), { recursive: true, filter: (from) => !from.endsWith(".map") });
copyFileSync(process.execPath, join(STAGE, "node"));

await build({
  entryPoints: [join(ROOT, "cli", "main.ts")],
  outfile: join(STAGE, "bin", "sidecar.mjs"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  logLevel: "error",
  banner: { js: 'import { createRequire as requireFrom } from "node:module"; const require = requireFrom(import.meta.url);' },
});
mkdirSync(join(STAGE, "server", "scripts"), { recursive: true });
copyFileSync(join(ROOT, "server", "scripts", "versions.ts"), join(STAGE, "server", "scripts", "versions.ts"));
copyFileSync(join(ROOT, "tools", "install.sh"), join(STAGE, "bin", "install.sh"));
writeFileSync(join(STAGE, "bin", "sidecar"), LAUNCHER);
chmodSync(join(STAGE, "bin", "sidecar"), 0o755);

const tarball = join(DIST, `sidecar-${version}-darwin-arm64.tgz`);
execFileSync("tar", ["-czf", tarball, "-C", DIST, "sidecar"]);
rmSync(STAGE, { recursive: true, force: true });
console.log(tarball);
