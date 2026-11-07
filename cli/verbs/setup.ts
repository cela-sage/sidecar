import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SidecarConfig } from "../../lib/sidecar/config.ts";
import { DesktopApp } from "../../tools/desktop.ts";
import { OpenCommand } from "./open.ts";
import { Server } from "../../tools/server.ts";

const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

const keyOf = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";

const addFirstProject = (): void => {
  const folder = process.cwd();
  if (SidecarConfig.read().projects?.length || folder === homedir()) return;
  const name = basename(folder);
  SidecarConfig.write({ projects: [{ key: keyOf(name), name, token: name, folder }] });
  console.log(`added ${folder} as your first project`);
};

async function update(): Promise<number> {
  if (Server.isPackage) return spawnSync("/bin/sh", [join(ROOT, "bin", "install.sh")], { stdio: "inherit" }).status ?? 1;
  if (spawnSync("git", ["-C", ROOT, "pull", "--ff-only"], { stdio: "inherit" }).status !== 0) {
    console.error(`update: git pull failed; sort out the checkout at ${ROOT} and retry`);
    return 1;
  }
  await Server.stop();
  return DesktopApp.install();
}

async function setup(): Promise<number> {
  addFirstProject();
  if ((await DesktopApp.install()) !== 0) return 1;
  await DesktopApp.quit();
  OpenCommand.launchDesktop();
  console.log("opened the desktop app");
  return 0;
}

export const SetupCommand = { setup, update };
