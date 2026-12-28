import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Desktop } from "../desktop.ts";
import { listDir } from "../file.ts";
import { MacApp } from "../mac-app.ts";
import { Pace } from "../pace.ts";
import { Processes } from "../processes.ts";
import { Refusal } from "../refusal.ts";
import { LaunchAgent } from "./launch-agent.ts";
import { SidecarLinks } from "./links.ts";
import { Sidecar } from "./paths.ts";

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

const demandTerminal = async (server: number): Promise<void> => {
  if (await isStartedBy(server))
    throw new Refusal("This terminal closes with Sidecar, so run it again in the Terminal app", 2);
  if (LaunchAgent.isInstalled() && !LaunchAgent.isReachable())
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

/** Runs outside the server, which goes with it, and quits the app first, since an open one starts the server again. */
const finish = async ({ isAppKept, server }: Uninstalling): Promise<string[]> => {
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

export const Uninstall = { demandTerminal, files, finish };
