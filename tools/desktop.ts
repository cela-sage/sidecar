import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Pace } from "../lib/pace.ts";
import { Desktop } from "../lib/desktop.ts";
import { SidecarServer } from "../lib/server/address.ts";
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
          stdio: "inherit",
        })
          .on("error", () => done(1))
          .on("close", (code) => done(code ?? 1));
      }),
  );

const isRunning = (): boolean => spawnSync("pgrep", ["-f", `${DESKTOP_APP}/Contents/MacOS/`]).status === 0;

// A running app keeps its old code, so an install quits it, by the flag because any other quit asks about the agents.
const quit = async (): Promise<void> => {
  if (!isRunning()) return;
  spawnSync(join(DESKTOP_APP, "Contents", "MacOS", NAME), [Quit.FLAG]);
  await Pace.until(() => !isRunning(), { every: 200, within: 8000 });
  if (isRunning()) spawnSync("pkill", ["-f", `${DESKTOP_APP}/Contents/MacOS/`]);
};

// Staged out of sight of any launcher, which would list a half-copied app and keep its name, then swapped in by rename.
const swapInApp = (built: string): boolean => {
  const scratch = mkdtempSync(join(tmpdir(), "sidecar-install-"));
  const staged = join(scratch, `${NAME}.app`);
  if (spawnSync("cp", ["-R", built, staged]).status !== 0) {
    console.error(`could not copy the app to ${staged}`);
    rmSync(scratch, { force: true, recursive: true });
    return false;
  }
  if (existsSync(DESKTOP_APP)) renameSync(DESKTOP_APP, join(scratch, "replaced"));
  renameSync(staged, DESKTOP_APP);
  rmSync(scratch, { force: true, recursive: true });
  return true;
};

const built = async (): Promise<string | undefined> => {
  if ((await buildDesktop()) !== 0) {
    console.error("the desktop build failed");
    return undefined;
  }
  const app = join(DESKTOP, "out", `${NAME}-darwin-${process.arch}`, `${NAME}.app`);
  if (existsSync(app)) return app;
  console.error(`the packaged app is not at ${app}`);
  return undefined;
};

const install = async (): Promise<number> => {
  const app = await built();
  if (!app) return 1;
  mkdirSync(dirname(DESKTOP_APP), { recursive: true });
  if (!swapInApp(app)) return 1;
  if (!(await SidecarServer.isUp()) && (await Server.start()) !== 0) return 1;
  console.log(`installed the desktop app at ${DESKTOP_APP}`);
  return 0;
};

if (import.meta.main) {
  if ((await install()) !== 0) process.exit(1);
  await quit();
  process.exit(spawnSync("/usr/bin/open", [DESKTOP_APP]).status ?? 1);
}
