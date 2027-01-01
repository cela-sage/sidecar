import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { Desktop } from "../lib/desktop.ts";
import { REASONS } from "./reasons.ts";

const root = import.meta.dirname;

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

/** macOS takes code inside an app for that app, so everything the server starts asks for privacy access as Sidecar. */
const bundleLauncher = async (app: string): Promise<void> => {
  const launcher = Desktop.launcher.in(app);
  mkdirSync(join(launcher, "Contents", "MacOS"), { recursive: true });
  mkdirSync(join(launcher, "Contents", "Resources"), { recursive: true });
  execFileSync("clang", ["-O2", "-o", Desktop.launcher.program(app), join(root, "launcher", "main.c")]);
  const { file, name } = await nodeTarball();
  const [node, nodeFile] = [Desktop.launcher.node(app), Desktop.launcher.nodeFile(app)];
  const helpers = dirname(nodeFile);
  mkdirSync(helpers, { recursive: true });
  execFileSync("tar", ["-xzf", file, "-C", helpers, "--strip-components=2", `${name}/bin/node`]);
  renameSync(join(helpers, "node"), nodeFile);
  symlinkSync(relative(dirname(node), nodeFile), node);
  cpSync(join(root, "icon.icns"), join(launcher, "Contents", "Resources", "icon.icns"));
  writeFileSync(
    join(launcher, "Contents", "Info.plist"),
    execFileSync("plutil", ["-convert", "xml1", "-o", "-", "-"], {
      encoding: "utf8",
      input: JSON.stringify({
        CFBundleDisplayName: Desktop.name,
        CFBundleExecutable: Desktop.launcher.name,
        CFBundleIconFile: "icon",
        CFBundleIdentifier: Desktop.launcher.id,
        CFBundleName: Desktop.name,
        CFBundlePackageType: "APPL",
        LSBackgroundOnly: true,
        ...REASONS,
      }),
    }),
  );
};

const buildChromeKey = (into: string): void => {
  execFileSync("swiftc", ["-O", "-o", join(into, Desktop.name), join(root, "chrome-key", "main.swift")], {
    stdio: "inherit",
  });
};

const buildIconRedraw = (into: string): void => {
  const source = join(root, "icon-redraw", "main.m");
  const out = join(into, Desktop.iconRedraw);
  execFileSync("clang", ["-O2", "-fobjc-arc", "-framework", "Foundation", "-o", out, source], { stdio: "inherit" });
};

export const Programs = { buildChromeKey, buildIconRedraw, bundleLauncher };
