import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Sidecar } from "../lib/sidecar/paths.ts";
import { DesktopApp } from "./desktop-app.ts";
import { OpenCommand } from "./open.ts";
import { Server } from "./server.ts";
import { Surface } from "./surface.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

const recordNode = (): void => writeFileSync(join(Sidecar.home(), "node"), `${process.execPath}\n`);

async function update(): Promise<number> {
  if (spawnSync("git", ["-C", ROOT, "pull", "--ff-only"], { stdio: "inherit" }).status !== 0) {
    console.error(`update: git pull failed; sort out the checkout at ${ROOT} and retry`);
    return 1;
  }
  if (Surface.read() !== "desktop") return Server.restart();
  await Server.stop();
  return DesktopApp.install();
}

async function setup(): Promise<number> {
  const arg = process.argv[3];
  let surface: Surface | undefined = arg === "desktop" || arg === "web" ? arg : undefined;
  if (!surface) {
    if (!process.stdin.isTTY) {
      console.error("run sidecar setup in a terminal, or sidecar setup desktop|web");
      return 2;
    }
    surface = await Surface.choose();
    if (!surface) {
      console.log("no choice made, nothing changed");
      return 1;
    }
  }
  Surface.write(surface);
  recordNode();
  if (surface === "desktop") {
    if ((await DesktopApp.install()) !== 0) return 1;
    await DesktopApp.quit();
    OpenCommand.launchDesktop();
    console.log("opened the desktop app");
    return 0;
  }
  if (!(await Server.isUp()) && (await Server.start()) !== 0) return 1;
  console.log("set up to run as a webapp in Chrome; sidecar open opens it");
  return 0;
}

export const SetupCommand = { setup, update };
