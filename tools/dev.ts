import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Desktop } from "../lib/desktop.ts";
import { Env } from "../lib/env.ts";
import { Pace } from "../lib/pace.ts";
import { SidecarServer } from "../lib/server/address.ts";
import { Quit } from "../shared/utils/quit.ts";
import { Server } from "./server.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const NUXT = join(ROOT, "node_modules", "nuxt", "bin", "nuxt.mjs");
const DESKTOP_APP = Desktop.app();
const APP_OWNER_CHECK = join(DESKTOP_APP, "Contents", "Resources", "output", "native", "Sidecar");

const isAppRunning = (): boolean => spawnSync("pgrep", ["-f", `${DESKTOP_APP}/Contents/MacOS/`]).status === 0;

// Reopening fresh drops any stale production bundle or failed hello without stopping running agents.
const openApp = async (): Promise<void> => {
  if (!existsSync(DESKTOP_APP)) {
    console.error(`Sidecar.app is not at ${DESKTOP_APP}; run pnpm app:install to build and install it`);
    return;
  }
  if (isAppRunning()) {
    spawnSync(join(DESKTOP_APP, "Contents", "MacOS", Desktop.name), [Quit.FLAG]);
    await Pace.until(() => !isAppRunning(), { every: 200, within: 8000 });
  }
  spawnSync("/usr/bin/open", [DESKTOP_APP]);
};

const run = async (): Promise<number> => {
  if (!existsSync(NUXT)) {
    console.error(`nuxt is not installed in ${ROOT}; run pnpm install there first`);
    return 1;
  }
  if ((await Server.stop()) !== 0) return 1;

  const ownerCheck = Env.owner.check ?? (existsSync(APP_OWNER_CHECK) ? APP_OWNER_CHECK : undefined);
  const child = spawn(process.execPath, [NUXT, "dev"], {
    cwd: ROOT,
    env: Env.inherit({
      SIDECAR_DEV_PEER_SECRET: randomBytes(32).toString("base64url"),
      ...(ownerCheck ? { SIDECAR_OWNER_CHECK: ownerCheck } : {}),
    }),
    stdio: "inherit",
  });

  let exited = false;
  const done = new Promise<number>((resolve) => {
    child.on("error", () => {
      exited = true;
      resolve(1);
    });
    child.on("close", (code, sig) => {
      exited = true;
      resolve(code ?? (sig ? 0 : 1));
    });
  });

  const forward = (sig: NodeJS.Signals): void => {
    if (!exited) child.kill(sig);
  };
  process.on("SIGINT", () => forward("SIGINT"));
  process.on("SIGTERM", () => forward("SIGTERM"));

  const ready = await Pace.until(async () => exited || (await SidecarServer.isUp()), { every: 500, within: 60_000 });
  if (ready && !exited) await openApp();
  return done;
};

if (import.meta.main) process.exit(await run());
