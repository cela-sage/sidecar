import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SidecarConfig } from "../lib/sidecar/config.ts";
import { Sidecar } from "../lib/sidecar/paths.ts";
import { DesktopApp } from "./desktop-app.ts";
import { ModCheck } from "./mod-check.ts";
import { OpenCommand } from "./open.ts";
import { Server } from "./server.ts";
import { Surface } from "./surface.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

const recordNode = (): void => writeFileSync(join(Sidecar.home(), "node"), `${process.execPath}\n`);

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
  if (Surface.read() !== "desktop") return Server.restart();
  await Server.stop();
  return DesktopApp.install();
}

const askedSurface = async (): Promise<Surface | undefined> => {
  if (Server.isPackage) return "web";
  const arg = process.argv[3];
  if (arg === "desktop" || arg === "web") return arg;
  if (process.stdin.isTTY) return Surface.choose();
  console.error("run sidecar setup in a terminal, or sidecar setup desktop|web");
  return undefined;
};

async function setup(): Promise<number> {
  const surface = await askedSurface();
  if (!surface) return process.stdin.isTTY ? (console.log("no choice made, nothing changed"), 1) : 2;
  Surface.write(surface);
  recordNode();
  addFirstProject();
  if (surface === "desktop") {
    if ((await DesktopApp.install()) !== 0) return 1;
    await DesktopApp.quit();
    OpenCommand.launchDesktop();
    console.log("opened the desktop app");
    return 0;
  }
  if (!(await Server.isUp()) && (await Server.start()) !== 0) return 1;
  console.log("set up to run as a webapp in Chrome; sidecar open opens it");
  ModCheck.tell();
  return 0;
}

export const SetupCommand = { setup, update };
