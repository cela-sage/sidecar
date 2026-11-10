import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  globSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, type BuildOptions } from "esbuild";
import { Desktop } from "../lib/sidecar/desktop.ts";

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, "dist");
const agentEntry = join(root, "..", "lib", "web", "page", "agent.ts");
const NAME = Desktop.name;
const BUNDLE_ID = Desktop.bundleId;
const VERSION = "0.1.0";

// An Apple Development signature keeps one designated requirement across builds, so a privacy grant survives an update, where ad hoc ties it to one build.
function signingIdentity(): string {
  const { stdout } = spawnSync("security", ["find-identity", "-v", "-p", "codesigning"], { encoding: "utf8" });
  return /\b([0-9A-F]{40}) "Apple Development: /.exec(stdout)?.[1] ?? "-";
}

// macOS takes code inside an app for that app, so everything the server starts asks for privacy access as Sidecar.
function bundleLauncher(app: string): void {
  const launcher = Desktop.launcher.in(app);
  mkdirSync(join(launcher, "Contents", "MacOS"), { recursive: true });
  mkdirSync(join(launcher, "Contents", "Resources"), { recursive: true });
  execFileSync("clang", ["-O2", "-o", Desktop.launcher.program(app), join(root, "launcher", "main.c")]);
  cpSync(join(root, "icon.icns"), join(launcher, "Contents", "Resources", "icon.icns"));
  writeFileSync(
    join(launcher, "Contents", "Info.plist"),
    execFileSync("plutil", ["-convert", "xml1", "-o", "-", "-"], {
      encoding: "utf8",
      input: JSON.stringify({
        CFBundleDisplayName: NAME,
        CFBundleExecutable: Desktop.launcher.name,
        CFBundleIconFile: "icon",
        CFBundleIdentifier: Desktop.launcher.id,
        CFBundleName: NAME,
        CFBundlePackageType: "APPL",
        LSBackgroundOnly: true,
      }),
    }),
  );
}

// The comment agent, bundled to one script with no imports so the webview preload can inject it inline into the page.
async function bundleAgent(): Promise<string> {
  const out = await build({
    bundle: true,
    entryPoints: [agentEntry],
    format: "esm",
    platform: "browser",
    target: "chrome120",
    write: false,
  });
  return out.outputFiles[0]?.text ?? "";
}

function setPlist(xml: string, key: string, value: string): string {
  const re = new RegExp(`(<key>${key}</key>\\s*<string>)[^<]*(</string>)`);
  return re.test(xml) ? xml.replace(re, `$1${value}$2`) : xml.replace("</dict>", `\t<key>${key}</key>\n\t<string>${value}</string>\n</dict>`);
}

const PLUGIN_DIRS = [".claude-plugin", "agents", "bin", "cli", "hooks", "lib", "rules", "server", "shared", "types"];

// The plugin carries no node_modules, so each script it runs ships bundled in place, under the path its callers name.
async function bundleScripts(repo: string, plugin: string): Promise<void> {
  const shared = {
    allowOverwrite: true,
    banner: { js: 'import { createRequire as requireFrom } from "node:module"; const require = requireFrom(import.meta.url);' },
    bundle: true,
    external: ["node-pty"],
    format: "esm",
    logLevel: "error",
    platform: "node",
    target: "node24",
  } satisfies BuildOptions;
  await build({
    ...shared,
    entryPoints: [{ in: join(repo, "cli", "main.ts"), out: "main" }],
    outExtension: { ".js": ".ts" },
    outdir: join(plugin, "cli"),
    splitting: true,
  });
  await build({
    ...shared,
    entryPoints: [join(repo, "server", "scripts", "versions.ts")],
    outfile: join(plugin, "server", "scripts", "versions.ts"),
  });
  cpSync(join(plugin, "..", "output", "server", "node_modules", "node-pty"), join(plugin, "node_modules", "node-pty"), {
    recursive: true,
    verbatimSymlinks: true,
  });
}

// The production server and the plugin files it reads are bundled in, so the app runs everything itself.
async function bundleServer(app: string): Promise<void> {
  const repo = join(root, "..");
  const built = join(repo, ".output-app");
  execFileSync(process.execPath, [join(repo, "node_modules", "nuxt", "bin", "nuxt.mjs"), "build"], {
    cwd: repo,
    env: { ...process.env, SIDECAR_ROOT: repo, SIDECAR_BUILD_DIR: built },
    stdio: "inherit",
  });
  const resources = join(app, "Contents", "Resources");
  cpSync(built, join(resources, "output"), { recursive: true, verbatimSymlinks: true });
  // pnpm leaves node-pty's spawn-helper without its exec bit, and a chmod at run time would write inside the signed bundle.
  for (const helper of globSync(
    join(resources, "output", "server", "node_modules", "node-pty", "prebuilds", "*", "spawn-helper"),
  ))
    chmodSync(helper, 0o755);
  // Copied per subdir rather than whole-repo, since the plugin dest lives under the repo's own out/ and cpSync rejects copying a tree into itself.
  const plugin = join(resources, "plugin");
  for (const dir of PLUGIN_DIRS)
    cpSync(join(repo, dir), join(plugin, dir), {
      filter: (src) => !/(^|\/)node_modules(\/|$)/.test(src),
      recursive: true,
    });
  await bundleScripts(repo, plugin);
}

function packDmg(app: string): string {
  const stage = join(root, "out", "dmg");
  const image = join(root, "out", `${NAME}.dmg`);
  rmSync(stage, { force: true, recursive: true });
  mkdirSync(stage, { recursive: true });
  execFileSync("cp", ["-R", app, join(stage, `${NAME}.app`)]);
  symlinkSync("/Applications", join(stage, "Applications"));
  execFileSync("hdiutil", ["create", "-volname", NAME, "-srcfolder", stage, "-ov", "-format", "UDZO", image], {
    stdio: "inherit",
  });
  rmSync(stage, { force: true, recursive: true });
  return image;
}

// Packaged by hand rather than @electron/packager, whose dependency walker cannot resolve its own modules under pnpm.
async function packageApp(): Promise<string> {
  const source = join(root, "node_modules", "electron", "dist", "Electron.app");
  const outDir = join(root, "out", `${NAME}-darwin-${process.arch}`);
  const app = join(outDir, `${NAME}.app`);
  rmSync(outDir, { force: true, recursive: true });
  mkdirSync(outDir, { recursive: true });
  cpSync(source, app, { recursive: true, verbatimSymlinks: true });

  const macos = join(app, "Contents", "MacOS");
  renameSync(join(macos, "Electron"), join(macos, NAME));

  // Overwrite Electron's own icon in place, so the name in Info.plist still resolves and no stale icon is cached under a new name.
  cpSync(join(root, "icon.icns"), join(app, "Contents", "Resources", "electron.icns"));

  const plistPath = join(app, "Contents", "Info.plist");
  let plist = readFileSync(plistPath, "utf8");
  for (const [key, value] of [
    ["CFBundleExecutable", NAME],
    ["CFBundleName", NAME],
    ["CFBundleDisplayName", NAME],
    ["CFBundleIdentifier", BUNDLE_ID],
  ])
    plist = setPlist(plist, key, value);
  writeFileSync(plistPath, plist);

  const payload = join(app, "Contents", "Resources", "app");
  rmSync(payload, { force: true, recursive: true });
  mkdirSync(payload, { recursive: true });
  cpSync(dist, join(payload, "dist"), { recursive: true });
  writeFileSync(
    join(payload, "package.json"),
    `${JSON.stringify({ main: "dist/main.cjs", name: "sidecar-desktop", productName: NAME, version: VERSION }, null, 2)}\n`,
  );

  await bundleServer(app);
  bundleLauncher(app);

  // Renaming the executable breaks the dist's ad-hoc signature, so the bundle is re-signed in place.
  execFileSync("codesign", ["--force", "--deep", "--timestamp=none", "--sign", signingIdentity(), app], {
    stdio: "inherit",
  });
  console.log(`packaged ${app}`);
  return app;
}

async function main(): Promise<void> {
  mkdirSync(join(root, "src", "generated"), { recursive: true });
  const agentSource = await bundleAgent();
  writeFileSync(join(root, "src", "generated", "agent.ts"), `export const agentSource = ${JSON.stringify(agentSource)};\n`);
  await build({
    bundle: true,
    entryPoints: {
      main: join(root, "src", "main.ts"),
      "preload-ui": join(root, "src", "preload-ui.ts"),
      "preload-webview": join(root, "src", "preload-webview.ts"),
    },
    external: ["electron"],
    format: "cjs",
    // .cjs, since the package is type:module and Electron would otherwise load the CommonJS output as ESM.
    outExtension: { ".js": ".cjs" },
    outdir: dist,
    platform: "node",
    target: "node22",
  });
  console.log(`built ${dist}`);
  if (!process.argv.includes("--package") && !process.argv.includes("--dmg")) return;
  const app = await packageApp();
  if (process.argv.includes("--dmg")) console.log(`packed ${packDmg(app)}`);
}

await main();
