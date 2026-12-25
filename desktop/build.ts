import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  cpSync,
  existsSync,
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
import { parseArgs } from "node:util";
import { flipFuses, FuseV1Options, FuseVersion } from "@electron/fuses";
import { build, type BuildOptions } from "esbuild";
import z from "zod";
import { Desktop } from "../lib/desktop.ts";
import { writeIcns } from "../tools/icons/icns.ts";
import { LogSourceMap } from "../tools/log/source-map.ts";
import { generate } from "./generate.ts";
import { Signing, type Signer } from "./signing.ts";
import { Env } from "../lib/env.ts";

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, "dist");
const NAME = Desktop.name;
const BUNDLE_ID = Desktop.bundleId;
const VERSION = z
  .object({ version: z.string() })
  .parse(JSON.parse(readFileSync(join(root, "..", "package.json"), "utf8"))).version;

// Pinned by hash, so a build never ships a Node it did not ask for, and kept in out/ so the next build reads it offline.
const nodeTarball = async (): Promise<{ file: string; name: string }> => {
  const version = "24.24.0";
  const sha256: Record<string, string> = {
    arm64: "a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14",
    x64: "584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272",
  };
  const name = `node-v${version}-darwin-${process.arch}`;
  const file = join(root, "out", "node", `${name}.tar.gz`);
  if (!existsSync(file)) {
    const url = `https://nodejs.org/dist/v${version}/${name}.tar.gz`;
    const reply = await fetch(url);
    if (!reply.ok) throw new Error(`${url} answered ${reply.status}`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(await reply.arrayBuffer()));
  }
  const got = createHash("sha256").update(readFileSync(file)).digest("hex");
  if (got !== sha256[process.arch])
    throw new Error(`${file} has sha256 ${got}, not the pinned ${sha256[process.arch]}`);
  return { file, name };
};

// macOS takes code inside an app for that app, so everything the server starts asks for privacy access as Sidecar.
const bundleLauncher = async (app: string): Promise<void> => {
  const launcher = Desktop.launcher.in(app);
  mkdirSync(join(launcher, "Contents", "MacOS"), { recursive: true });
  mkdirSync(join(launcher, "Contents", "Resources"), { recursive: true });
  execFileSync("clang", ["-O2", "-o", Desktop.launcher.program(app), join(root, "launcher", "main.c")]);
  const { file, name } = await nodeTarball();
  const macos = dirname(Desktop.launcher.node(app));
  execFileSync("tar", ["-xzf", file, "-C", macos, "--strip-components=2", `${name}/bin/node`]);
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
};

export interface PlistSetOptions {
  xml: string;
  key: string;
  value: string;
}

const setPlist = ({ xml, key, value }: PlistSetOptions): string => {
  const re = new RegExp(`(<key>${key}</key>\\s*<string>)[^<]*(</string>)`);
  return re.test(xml)
    ? xml.replace(re, `$1${value}$2`)
    : xml.replace("</dict>", `\t<key>${key}</key>\n\t<string>${value}</string>\n</dict>`);
};

const PLUGIN_DIRS = [".claude-plugin", "agents", "bin", "cli", "hooks", "lib", "rules", "server", "shared", "types"];

// The plugin carries no node_modules, so each script it runs ships bundled in place, under the path its callers name.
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
  const versionWriter = join("server", "scripts", "version-writer.ts");
  await build({ ...shared, entryPoints: [join(repo, versionWriter)], outfile: join(plugin, versionWriter) });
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

// The production server and the plugin files it reads are bundled in, so the app runs everything itself.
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

// LZMA packs a smaller image than the usual zlib, and every macOS that runs Sidecar opens it.
const packDmg = (app: string): string => {
  const stage = join(root, "out", "dmg");
  const image = join(root, "out", `${NAME}.dmg`);
  rmSync(stage, { force: true, recursive: true });
  mkdirSync(stage, { recursive: true });
  execFileSync("cp", ["-R", app, join(stage, `${NAME}.app`)]);
  symlinkSync("/Applications", join(stage, "Applications"));
  execFileSync("hdiutil", ["create", "-volname", NAME, "-srcfolder", stage, "-ov", "-format", "ULMO", image], {
    stdio: "inherit",
  });
  rmSync(stage, { force: true, recursive: true });
  return image;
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

  const plistPath = join(app, "Contents", "Info.plist");
  let plist = readFileSync(plistPath, "utf8");
  for (const [key, value] of [
    ["CFBundleExecutable", NAME],
    ["CFBundleName", NAME],
    ["CFBundleDisplayName", NAME],
    ["CFBundleIdentifier", BUNDLE_ID],
    ["CFBundleShortVersionString", VERSION],
    ["CFBundleVersion", VERSION],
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
  await bundleLauncher(app);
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
  const image = packDmg(app);
  Signing.notarize({ image, app, who });
  console.info(`packed ${image}`);
  for (const team of asked.zip) console.info(`packed ${await packZip({ app, team, who })}`);
};

await main();
