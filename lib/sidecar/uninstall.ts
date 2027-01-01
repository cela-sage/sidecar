import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Desktop } from "../desktop.ts";
import { homePath, listDir } from "../file.ts";
import { MacApp } from "../mac-app.ts";
import { Pace } from "../pace.ts";
import { Processes } from "../processes.ts";
import { Refusal } from "../refusal.ts";
import { LaunchAgent } from "./launch-agent.ts";
import { SidecarLinks } from "./links.ts";
import { isLiveRoot, realOf, Sidecar } from "./paths.ts";

export interface Uninstalling {
  isAppKept: boolean;
  server: number;
}

const ENDS_MS = 10_000;
const BY_BUNDLE_ID = ["Caches", "HTTPStorages", "Logs", "Preferences", "Saved Application State", "WebKit"];

const isStartedBy = async (server: number): Promise<boolean> => {
  const parents = new Map((await Processes.list()).map(({ parent, pid }) => [pid, parent]));
  for (let pid = process.ppid; pid > 1; pid = parents.get(pid) ?? 0) if (pid === server) return true;
  return false;
};

// What the server lists and what this process removes have to be one Sidecar, or a yes for a test copy would take the user's.
const demandSame = (home: string): void => {
  if (realOf(home) !== realOf(Sidecar.home()))
    throw new Refusal(
      `${homePath(home)} is the Sidecar that answers and ${homePath(Sidecar.home())} the one this terminal names, so nothing was removed. Set SIDECAR_URL and CLAUDE_CONFIG_DIR to the same one`,
      2,
    );
};

const demandTerminal = async (server: number): Promise<void> => {
  if (await isStartedBy(server))
    throw new Refusal("This terminal closes with Sidecar, so run it again in the Terminal app", 2);
  if (isLiveRoot() && LaunchAgent.isInstalled() && !LaunchAgent.isReachable())
    throw new Refusal("macOS does not let this terminal stop Sidecar's server, so run it again in a new window", 2);
};

const isOurs = (name: string): boolean =>
  [Desktop.bundleId, Desktop.launcher.id].some((id) => name === id || name.startsWith(`${id}.`));

const files = (): string[] => {
  const library = join(homedir(), "Library");
  const named = BY_BUNDLE_ID.map((folder) => join(library, folder)).flatMap((folder) =>
    listDir(folder)
      .filter(isOurs)
      .map((name) => join(folder, name)),
  );
  return [Sidecar.home(), join(library, "Application Support", Desktop.name), ...named];
};

const endServer = async (pid: number): Promise<void> => {
  const isGone = (): boolean => !Processes.isAlive(pid);
  for (const signal of ["SIGTERM", "SIGKILL"] as const) {
    if (isGone()) return;
    process.kill(pid, signal);
    await Pace.until(isGone, { every: 100, within: ENDS_MS });
  }
};

// The app, launchd's job, the permissions and the command are the installed Sidecar's, whichever copy asks.
const finishCopy = async (server: number): Promise<string[]> => {
  const home = Sidecar.home();
  await endServer(server);
  await MacApp.remove(home);
  return [home].filter((path) => existsSync(path));
};

// An open app starts the server again, so it is quit first.
const finishInstalled = async ({ isAppKept, server }: Uninstalling): Promise<string[]> => {
  const apps = Desktop.places.filter(Desktop.isMine);
  for (const app of Desktop.places) await MacApp.quit(app);
  await LaunchAgent.uninstall();
  await endServer(server);
  await MacApp.forgetPermissions();
  if (!isAppKept) for (const app of apps) await MacApp.uninstall(app);
  SidecarLinks.remove();
  const going = files();
  for (const path of going) await MacApp.remove(path);
  return [...(isAppKept ? [] : apps), ...going].filter((path) => existsSync(path));
};

/** Runs outside the server, which goes with it. */
const finish = (uninstalling: Uninstalling): Promise<string[]> =>
  isLiveRoot() ? finishInstalled(uninstalling) : finishCopy(uninstalling.server);

export const Uninstall = { demandSame, demandTerminal, files, finish };
