import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, globSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { flipFuses, FuseV1Options, FuseVersion } from "@electron/fuses";
import { build, type BuildOptions } from "esbuild";
import z from "zod";
import { Desktop } from "../lib/desktop.ts";
import { writeIcns } from "../tools/icons/icns.ts";
import { writeMenuBarIcon } from "../tools/icons/menu-bar.ts";
import { LogSourceMap } from "../tools/log/source-map.ts";
import { DiskImage } from "./disk-image.ts";
import { generate } from "./generate.ts";
import { MoveInPage } from "./move-in.ts";
import { Programs } from "./programs.ts";
import { REASONS } from "./reasons.ts";
import { Signing, type Signer } from "./signing.ts";
import { Env } from "../lib/env.ts";

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, "dist");
const NAME = Desktop.name;
const BUNDLE_ID = Desktop.bundleId;
const VERSION = z
  .object({ version: z.string() })
  .parse(JSON.parse(readFileSync(join(root, "..", "package.json"), "utf8"))).version;

export interface PlistSetOptions {
  xml: string;
  key: string;
  value: string;
}

const setPlist = ({ xml, key, value }: PlistSetOptions): string => {
  const re = new RegExp(`(<key>${key}</key>\\s*<string>)[^<]*(</string>)`);
  return re.test(xml)
    ? xml.replace(re, `$1${value}$2`)
    : xml.replace(/<\/dict>(?=\s*<\/plist>)/, `\t<key>${key}</key>\n\t<string>${value}</string>\n</dict>`);
};

const PLUGIN_DIRS = [".claude-plugin", "agents", "bin", "cli", "hooks", "lib", "rules", "server", "shared", "types"];

const bundleScripts = async (repo: string, plugin: string): Promise<void> => {
  const shared = {
    allowOverwrite: true,
    banner: {
      js: 'import { createRequire as requireFrom } from "node:module"; const require = requireFrom(import.meta.url);',
    },
    bundle: true,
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
  for (const name of ["maker-filler.ts", "search-reader.ts", "spend-filler.ts", "version-writer.ts"]) {
    const script = join("server", "scripts", name);
    await build({ ...shared, entryPoints: [join(repo, script)], outfile: join(plugin, script) });
  }
};

// pnpm leaves node-pty's spawn-helper without its exec bit, and a chmod at run time would write inside the signed bundle.
const markHelpersExecutable = (resources: string): void => {
  for (const helper of globSync(
    join(resources, "output", "server", "node_modules", "node-pty", "prebuilds", "*", "spawn-helper"),
  ))
    chmodSync(helper, 0o755);
};

// Copied per subdir rather than whole-repo, since the plugin dest lives under the repo's own out/ and cpSync rejects copying a tree into itself.
const copyPlugin = (repo: string, plugin: string): void => {
  for (const dir of PLUGIN_DIRS)
    cpSync(join(repo, dir), join(plugin, dir), {
      filter: (src) => !/(^|\/)node_modules(\/|$)/.test(src),
      recursive: true,
    });
};

const bundleServer = async (app: string): Promise<void> => {
  const repo = join(root, "..");
  const built = join(repo, ".output-app");
  execFileSync(process.execPath, [join(repo, "node_modules", "nuxt", "bin", "nuxt.mjs"), "build"], {
    cwd: repo,
    env: Env.inherit({ SIDECAR_ROOT: repo, SIDECAR_BUILD_DIR: built }),
    stdio: "inherit",
  });
  const resources = join(app, "Contents", "Resources");
  cpSync(built, join(resources, "output"), { recursive: true, verbatimSymlinks: true });
  markHelpersExecutable(resources);
  const plugin = join(resources, "plugin");
  copyPlugin(repo, plugin);
  await bundleScripts(repo, plugin);
};

interface ZipOptions {
  app: string;
  team: string;
  who: Signer;
}

// Squirrel takes an update as a zip, and one for an older team is the same app under the signature its apps know.
const packZip = async ({ app, team, who }: ZipOptions): Promise<string> => {
  const by = team === who.team ? who : Signing.identityOf(team);
  if (!by) throw new Error(`the keychain holds no identity of team ${team}`);
  const folder = join(root, "out", team);
  const zip = join(folder, `${NAME}.zip`);
  rmSync(folder, { force: true, recursive: true });
  mkdirSync(folder, { recursive: true });
  const signed = by === who ? app : join(folder, `${NAME}.app`);
  if (signed !== app) {
    execFileSync("cp", ["-R", app, signed]);
    rmSync(join(signed, "Contents", "CodeResources"), { force: true });
    await Signing.sign(signed, by);
  }
  execFileSync("ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", signed, zip]);
  return zip;
};

// Overwrite Electron's own icon in place, so the name in Info.plist still resolves and no stale icon is cached under a new name.
const replaceIcon = (app: string): void =>
  cpSync(join(root, "icon.icns"), join(app, "Contents", "Resources", "electron.icns"));

// Electron looks for its helpers under the app's own name too, and a program without a CFBundleExecutable is named as its bundle.
const renameHelpers = (app: string): void => {
  const frameworks = join(app, "Contents", "Frameworks");
  for (const was of globSync("Electron Helper*.app", { cwd: frameworks }).map((file) => basename(file, ".app"))) {
    const name = was.replace("Electron", NAME);
    const helper = join(frameworks, `${name}.app`);
    renameSync(join(frameworks, `${was}.app`), helper);
    renameSync(join(helper, "Contents", "MacOS", was), join(helper, "Contents", "MacOS", name));
    const plist = join(helper, "Contents", "Info.plist");
    writeFileSync(plist, setPlist({ xml: readFileSync(plist, "utf8"), key: "CFBundleName", value: name }));
  }
};

// The fuses live in the framework every process of the app shares, so no script can run as the signed app.
const closeFuses = async (app: string): Promise<void> => {
  await flipFuses(app, {
    version: FuseVersion.V1,
    [FuseV1Options.RunAsNode]: false,
    [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
    [FuseV1Options.EnableNodeCliInspectArguments]: false,
  });
};

// Electron 42 and later fetch their binary on the first require, with no postinstall, and this build copies it off disk.
const electronApp = (): string => {
  const electron = join(root, "node_modules", "electron");
  execFileSync(process.execPath, [join(electron, "install.js")], { stdio: "inherit" });
  return join(electron, "dist", "Electron.app");
};

// Packaged by hand rather than @electron/packager, whose dependency walker cannot resolve its own modules under pnpm.
const packageApp = async (who: Signer): Promise<string> => {
  const source = electronApp();
  const outDir = join(root, "out", `${NAME}-darwin-${process.arch}`);
  const app = join(outDir, `${NAME}.app`);
  rmSync(outDir, { force: true, recursive: true });
  mkdirSync(outDir, { recursive: true });
  cpSync(source, app, { recursive: true, verbatimSymlinks: true });
  await writeIcns(join(root, "icon.icns"));

  const macos = join(app, "Contents", "MacOS");
  renameSync(join(macos, "Electron"), join(macos, NAME));
  replaceIcon(app);
  renameHelpers(app);

  const plistPath = join(app, "Contents", "Info.plist");
  let plist = readFileSync(plistPath, "utf8");
  for (const [key, value] of [
    ["CFBundleExecutable", NAME],
    ["CFBundleName", NAME],
    ["CFBundleDisplayName", NAME],
    ["CFBundleIdentifier", BUNDLE_ID],
    ["CFBundleShortVersionString", VERSION],
    ["CFBundleVersion", VERSION],
    ...Object.entries(REASONS),
  ])
    plist = setPlist({ xml: plist, key, value });
  writeFileSync(plistPath, plist);

  const payload = join(app, "Contents", "Resources", "app");
  rmSync(payload, { force: true, recursive: true });
  mkdirSync(payload, { recursive: true });
  cpSync(dist, join(payload, "dist"), { recursive: true });
  writeFileSync(
    join(payload, "package.json"),
    `${JSON.stringify({ main: "dist/main.cjs", name: "sidecar-desktop", productName: NAME, version: VERSION }, undefined, 2)}\n`,
  );

  await bundleServer(app);
  await Programs.bundleLauncher(app);
  await closeFuses(app);
  await Signing.sign(app, who);
  console.info(`packaged ${app}`);
  return app;
};

// The shell bundles to .cjs, since the package is type:module and Electron would otherwise load the CommonJS output as ESM.
const main = async (): Promise<void> => {
  await generate();
  await build({
    bundle: true,
    entryPoints: {
      main: join(root, "src", "main.ts"),
      "preload-move-in": join(root, "src", "preload", "move-in.ts"),
      "preload-ui": join(root, "src", "preload", "ui.ts"),
      "preload-webview": join(root, "src", "preload", "webview.ts"),
    },
    external: ["electron"],
    format: "cjs",
    outExtension: { ".js": ".cjs" },
    outdir: dist,
    platform: "node",
    sourcemap: "external",
    sourcesContent: false,
    target: "node22",
  });
  await MoveInPage.build(dist);
  await writeMenuBarIcon(join(dist, Desktop.menuBarIcon));
  Programs.buildChromeKey(dist);
  Programs.buildIconRedraw(dist);
  for (const map of globSync(join(dist, "*.map"))) LogSourceMap.trim({ from: map, repo: join(root, ".."), to: map });
  console.info(`built ${dist}`);
  const { values: asked } = parseArgs({
    options: {
      package: { type: "boolean", default: false },
      dmg: { type: "boolean", default: false },
      zip: { type: "string", multiple: true, default: [] },
    },
  });
  if (!asked.package && !asked.dmg) return;
  const who = Signing.identity();
  const app = await packageApp(who);
  if (!asked.dmg) return;
  const image = await DiskImage.pack(app, join(root, "out"));
  Signing.notarize({ image, app, who });
  console.info(`packed ${image}`);
  for (const team of asked.zip) console.info(`packed ${await packZip({ app, team, who })}`);
};

await main();
