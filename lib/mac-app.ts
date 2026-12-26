import { join } from "node:path";
import { Command } from "./command.ts";
import { Desktop } from "./desktop.ts";
import { Pace } from "./pace.ts";
import { Processes } from "./processes.ts";
import { Quit } from "../shared/utils/quit.ts";

const HDIUTIL = "/usr/bin/hdiutil";
const MOUNTED = new RegExp(`\\t(/Volumes/${Desktop.name}(?: \\d+)?)$`, "gm");
const QUITS_MS = 8000;
const EJECTS_MS = 10_000;

// Without the mark of a download, or macOS would ask about the copy again.
const copy = async (from: string, to: string): Promise<void> =>
  void (await Command.run(["/usr/bin/ditto", "--noqtn", from, to]));

// By rm, since Electron's own fs takes an .asar inside an app for a folder and stops there.
const remove = async (path: string): Promise<void> => void (await Command.ask(["/bin/rm", "-rf", path]));

const versionOf = (app: string): Promise<string> => {
  const plist = join(app, "Contents", "Info.plist");
  return Command.ask(["/usr/bin/plutil", "-extract", "CFBundleShortVersionString", "raw", plist]);
};

const open = async (app: string): Promise<void> => void (await Command.run(["/usr/bin/open", "-n", app]));

const openBehind = async (app: string, ...args: string[]): Promise<boolean> =>
  (await Command.answer(["/usr/bin/open", "-g", "-n", app, "--args", ...args])).isOk;

const running = async (app: string): Promise<number[]> => {
  const programs = join(app, "Contents", "MacOS");
  return (await Processes.list()).flatMap(({ command, pid }) => (command.startsWith(programs) ? [pid] : []));
};

// A running app keeps its old code, so it is quit by the flag, because any other quit asks about the agents.
const quit = async (app: string): Promise<void> => {
  if (!(await running(app)).length) return;
  await Command.answer([Desktop.program(app), Quit.FLAG]);
  if (await Pace.until(async () => !(await running(app)).length, { every: 200, within: QUITS_MS })) return;
  for (const pid of await running(app)) process.kill(pid);
};

// Asked of hdiutil, since a look into /Volumes would have macOS ask about removable disks.
const disks = async (): Promise<string[]> =>
  [...(await Command.ask([HDIUTIL, "info"])).matchAll(MOUNTED)].flatMap(([, volume]) => volume ?? []);

const eject = async (): Promise<void> => {
  for (const disk of await disks()) {
    const isOut = async (): Promise<boolean> => (await Command.answer([HDIUTIL, "detach", disk])).isOk;
    await Pace.until(isOut, { every: 500, within: EJECTS_MS });
  }
};

export const MacApp = { copy, disks, eject, open, openBehind, quit, remove, versionOf };
