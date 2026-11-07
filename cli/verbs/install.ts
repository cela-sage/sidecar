import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, readlinkSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { configRoot } from "../../lib/sidecar/paths.ts";
import { claudeBinary } from "../../server/utils/sessions/jobs.ts";
import { DesktopApp } from "../../tools/desktop.ts";

const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const BASE = join(homedir(), ".sidecar");
const APP = join(BASE, "app");
const NEXT = join(BASE, "next");
const OLD = join(BASE, "old");
const COMMAND = join(homedir(), ".local", "bin", "sidecar");
const LINK = join(configRoot(), "skills", "sidecar");

const isOurs = (link: string): boolean => lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink() === true && readlinkSync(link) === APP;

const says = (): string =>
  [
    "Installing the sidecar for Claude Code. It adds:",
    `  ${APP}, the plugin and its server with their own Node`,
    `  ${DesktopApp.path}, the desktop app`,
    `  ${LINK}, a link that makes it a Claude Code plugin, which adds about 9 KB of instructions to every conversation`,
    `  ${COMMAND}, the command`,
    "  a LaunchAgent that keeps its server running on localhost from every login",
    `Your data stays in ${join(configRoot(), "sidecar")}, and sidecar uninstall removes all of it.`,
  ].join("\n");

const back = (): number => {
  rmSync(APP, { recursive: true, force: true });
  if (existsSync(OLD)) renameSync(OLD, APP);
  console.error(existsSync(APP) ? "so the version it replaced stays in place" : "so nothing stays in place");
  return 1;
};

const run = (): number => {
  if (spawnSync(claudeBinary(), ["--version"]).error) {
    console.error("Claude Code is not installed, and the sidecar is a plugin for it. Install Claude Code, sign in, then run this again");
    return 1;
  }
  const held = lstatSync(LINK, { throwIfNoEntry: false }) && !isOurs(LINK);
  if (held) {
    console.error(`${LINK} already holds a sidecar that this did not install, so this stops. Remove it and run this again`);
    return 1;
  }
  console.log(says());
  if (existsSync(APP)) spawnSync(join(APP, "bin", "sidecar"), ["stop"], { stdio: "inherit" });
  rmSync(NEXT, { recursive: true, force: true });
  mkdirSync(BASE, { recursive: true });
  cpSync(ROOT, NEXT, { recursive: true });
  rmSync(OLD, { recursive: true, force: true });
  if (existsSync(APP)) renameSync(APP, OLD);
  renameSync(NEXT, APP);
  mkdirSync(dirname(LINK), { recursive: true });
  if (!isOurs(LINK)) symlinkSync(APP, LINK);
  mkdirSync(dirname(COMMAND), { recursive: true });
  writeFileSync(COMMAND, `#!/bin/sh\nexec "${join(APP, "bin", "sidecar")}" "$@"\n`, { mode: 0o755 });
  const setup = spawnSync(join(APP, "bin", "sidecar"), ["setup"], { stdio: "inherit" });
  if (setup.status !== 0) return back();
  rmSync(OLD, { recursive: true, force: true });
  console.log(`Next, run \`claude\` in ${process.cwd()} once and accept its prompt, because Claude Code starts no agent in a folder it does not trust.`);
  return 0;
};

export const InstallCommand = { run };
