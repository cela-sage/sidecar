import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { Commands } from "../lib/sidecar/commands.ts";
import { DesktopApp } from "./desktop-app.ts";
import { Server } from "./server.ts";
import { Surface } from "./surface.ts";

type Point = { key?: string; slug?: string };

const ADDRESS = Server.address;
// Absolute, because a bin/open earlier on PATH shadows the system one inside a Notes-style tree.
const OPEN = "/usr/bin/open";

const launchDesktop = (): boolean => spawnSync(OPEN, [DesktopApp.path]).status === 0;

function installedApp(): string | undefined {
  const dir = join(homedir(), "Applications", "Chrome Apps.localized");
  if (!existsSync(dir)) return undefined;
  // Found by the start URL its Chrome shim records, so renaming the app at install time does not lose it.
  return readdirSync(dir)
    .filter((name) => name.endsWith(".app"))
    .map((name) => join(dir, name))
    .find((app) => {
      const plistPath = join(app, "Contents", "Info.plist");
      const { stdout } = spawnSync("plutil", ["-extract", "CrAppModeShortcutURL", "raw", "-o", "-", plistPath], {
        encoding: "utf8",
      });
      return stdout.trim() === `${ADDRESS}/`;
    });
}

async function listenersAfterPointing({ key, slug }: Point): Promise<number> {
  const reply = await fetch(`${Server.loopback}/api/follow`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ key, slug, source: "claude" }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => undefined);
  if (!reply?.ok) return 0;
  const { listeners } = (await reply.json().catch(() => ({}))) as { listeners?: number };
  return listeners ?? 0;
}

// Chrome lists its app windows too, so a sidecar already open is raised, even one still reconnecting after a restart.
const RAISE = `on run argv
  if application "Google Chrome" is not running then return "none"
  tell application "Google Chrome"
    repeat with w in windows
      set i to 0
      repeat with t in tabs of w
        set i to i + 1
        if URL of t starts with (item 1 of argv) then
          set active tab index of w to i
          set index of w to 1
          activate
          return "raised"
        end if
      end repeat
    end repeat
  end tell
  return "none"
end run`;

const raiseOpenWindow = (): boolean =>
  spawnSync("osascript", ["-e", RAISE, `${ADDRESS}/`], { encoding: "utf8" }).stdout.trim() === "raised";

async function open({ key = process.env.CLAUDE_CODE_SESSION_ID?.slice(0, 8), slug }: Point): Promise<number> {
  if (slug && !key) {
    console.error(`no conversation to open ${slug} in: run it inside Claude Code, or give the key`);
    return 2;
  }
  if (!(await Server.isUp()) && (await Server.start()) !== 0) return 1;
  let surface = Surface.read();
  // First run with a terminal attached picks the surface now; inside Claude Code there is no TTY, so it falls back.
  if (!surface && process.stdin.isTTY) {
    surface = await Surface.choose();
    if (surface) {
      Surface.write(surface);
      if (surface === "desktop" && !DesktopApp.isInstalled() && (await DesktopApp.install()) !== 0) return 1;
    }
  }
  const listening = key ? await listenersAfterPointing({ key, slug }) : 0;
  const what = slug ? `${slug} in conversation ${key}` : `conversation ${key}`;
  if (raiseOpenWindow()) {
    console.log(`brought the open sidecar to the front${key ? ` on ${what}` : ""}`);
    return 0;
  }
  // Desktop surface opens the real-page shell and wins over Chrome; webapp never does, so it skips to a Chrome window.
  if (surface !== "web" && DesktopApp.isInstalled() && launchDesktop()) {
    console.log(`opened the desktop app${key ? ` on ${what}` : ""}`);
    return 0;
  }
  if (listening) {
    console.log(`moved the open sidecar to ${what}`);
    return 0;
  }
  // The installed app opens on its home, which follows the point just made.
  const app = installedApp();
  if (app && spawnSync(OPEN, [app]).status === 0) {
    console.log(`opened the ${basename(app, ".app")} app`);
    return 0;
  }
  const page = key ? `${ADDRESS}/c/${key}${slug ? `?artifact=${encodeURIComponent(slug)}` : ""}` : `${ADDRESS}/`;
  // -n hands --app to a Chrome that is already running; without it the flag is dropped.
  if (spawnSync(OPEN, ["-na", "Google Chrome", "--args", `--app=${page}`]).status === 0) {
    console.log(`opened ${page} in a Chrome app window`);
    return 0;
  }
  if (spawnSync(OPEN, [page]).status === 0) {
    console.log(`opened ${page} in the browser`);
    return 0;
  }
  console.error(`could not open ${page}`);
  return 1;
}

async function run(args: string[]): Promise<number> {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: { artifact: { type: "string" } },
  });
  const key = positionals[0] ?? process.env.CLAUDE_CODE_SESSION_ID?.slice(0, 8);
  return open({ key, slug: values.artifact && Commands.artifact(values.artifact, key) });
}

export const OpenCommand = { run, launchDesktop };
