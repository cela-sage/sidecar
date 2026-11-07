import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Desktop } from "../lib/sidecar/desktop.ts";
import { Runtime } from "../lib/sidecar/runtime.ts";
import { SidecarServer } from "../lib/sidecar/server.ts";
import { Quit } from "../shared/utils/quit.ts";
import { Server } from "./server.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const NAME = Desktop.name;
const DESKTOP = join(ROOT, "desktop");
const DESKTOP_APP = Desktop.app();

const buildDesktop = (): Promise<number> =>
  Server.oneAtATime(
    () =>
      new Promise((done) => {
        spawn(process.execPath, [join(DESKTOP, "build.ts"), "--package"], {
          cwd: DESKTOP,
          env: Runtime.asNode(),
          stdio: "inherit",
        })
          .on("error", () => done(1))
          .on("close", (code) => done(code ?? 1));
      }),
  );

const isRunning = (): boolean => spawnSync("pgrep", ["-f", `${DESKTOP_APP}/Contents/MacOS/`]).status === 0;

// A running app keeps its old code, so an install quits it, by the flag because any other quit asks about the agents.
async function quit(): Promise<void> {
  if (!isRunning()) return;
  spawnSync(join(DESKTOP_APP, "Contents", "MacOS", NAME), [Quit.FLAG]);
  for (const end = Date.now() + 8000; isRunning() && Date.now() < end;) await sleep(200);
  if (isRunning()) spawnSync("pkill", ["-f", `${DESKTOP_APP}/Contents/MacOS/`]);
}

// Staged beside the live bundle and swapped in by rename, so a running app never spawns a helper from a half-copied one.
function swapInApp(built: string): boolean {
  const staged = `${DESKTOP_APP}.new`;
  const replaced = `${DESKTOP_APP}.old`;
  rmSync(staged, { force: true, recursive: true });
  if (spawnSync("cp", ["-R", built, staged]).status !== 0) {
    console.error(`could not copy the app to ${staged}`);
    return false;
  }
  rmSync(replaced, { force: true, recursive: true });
  if (existsSync(DESKTOP_APP)) renameSync(DESKTOP_APP, replaced);
  renameSync(staged, DESKTOP_APP);
  rmSync(replaced, { force: true, recursive: true });
  return true;
}

// A package carries the app prebuilt in its desktop folder, and a checkout builds it from desktop/.
async function built(): Promise<string | undefined> {
  if (Server.isPackage) return join(DESKTOP, `${NAME}.app`);
  const electron = join(DESKTOP, "node_modules", "electron");
  // desktop/ is a pnpm package of its own, which the root install never reaches.
  if (!existsSync(electron)) spawnSync("pnpm", ["install", "--frozen-lockfile"], { cwd: DESKTOP, stdio: "inherit" });
  // pnpm can link Electron without running its postinstall, so fetch the binary ourselves when it is absent.
  if (!existsSync(join(electron, "dist")) && existsSync(join(electron, "install.js"))) {
    spawnSync(process.execPath, [join(electron, "install.js")], { cwd: DESKTOP, env: Runtime.asNode(), stdio: "inherit" });
  }
  if (!existsSync(join(electron, "dist"))) {
    console.error(
      `electron's binary is missing in ${DESKTOP} and could not be fetched; run: (cd ${DESKTOP} && pnpm approve-builds)`,
    );
    return undefined;
  }
  if ((await buildDesktop()) !== 0) {
    console.error("the desktop build failed");
    return undefined;
  }
  const app = join(DESKTOP, "out", `${NAME}-darwin-${process.arch}`, `${NAME}.app`);
  if (existsSync(app)) return app;
  console.error(`the packaged app is not at ${app}`);
  return undefined;
}

async function install(): Promise<number> {
  const app = await built();
  if (!app) return 1;
  mkdirSync(dirname(DESKTOP_APP), { recursive: true });
  if (!swapInApp(app)) return 1;
  if (!(await SidecarServer.isUp()) && (await Server.start()) !== 0) return 1;
  console.log(`installed the desktop app at ${DESKTOP_APP}`);
  return 0;
}

export const DesktopApp = { built };

if (import.meta.main) {
  if ((await install()) !== 0) process.exit(1);
  await quit();
  process.exit(spawnSync("/usr/bin/open", [DESKTOP_APP]).status ?? 1);
}
