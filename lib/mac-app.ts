import { existsSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Command } from "./command.ts";
import { Desktop } from "./desktop.ts";
import { Pace } from "./pace.ts";
import { Processes, type RunningProcess } from "./processes.ts";
import { Quit } from "../shared/utils/quit.ts";

const ON_DISK = new RegExp(`/Volumes/${Desktop.name}(?: \\d+)?(?=/)`);
const QUITS_MS = 8000;
const EJECTS_MS = 10_000;
const REDRAWS_MS = 30_000;
const MOVE = `require("node:fs").renameSync(...process.argv.slice(1))`;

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

const show = async (folder: string): Promise<void> => void (await Command.answer(["/usr/bin/open", folder]));

// Another user of the Mac can have the same app open, and theirs is not this one's to quit.
const running = async (app: string): Promise<number[]> => {
  const programs = join(app, "Contents", "MacOS");
  const mine = process.getuid?.();
  const isIt = ({ command, user }: RunningProcess): boolean => user === mine && command.startsWith(programs);
  return (await Processes.list()).filter(isIt).map(({ pid }) => pid);
};

// A running app keeps its old code, so it is quit by the flag, because any other quit asks about the agents.
const quit = async (app: string): Promise<void> => {
  if (!(await running(app)).length) return;
  await Command.answer([Desktop.program(app), Quit.FLAG]);
  if (await Pace.until(async () => !(await running(app)).length, { every: 200, within: QUITS_MS })) return;
  for (const pid of await running(app)) process.kill(pid);
};

// The app moves itself out, because macOS asks about whoever takes an app away and lets its own signer do it.
const uninstall = async (app: string): Promise<void> => {
  if (!existsSync(app)) return;
  const scratch = await mkdtemp(join(tmpdir(), "sidecar-uninstall-"));
  const node = Desktop.launcher.node(app);
  await Command.answer(Desktop.asItself(app, node, "--eval", MOVE, app, join(scratch, "gone")));
  await remove(scratch);
  await remove(app);
};

const forgetPermissions = async (): Promise<void> =>
  void (await Command.answer(["/usr/bin/tccutil", "reset", "All", Desktop.bundleId]));

const redrawIcon = async (program: string): Promise<void> =>
  void (await Command.run([program, Desktop.bundleId], { timeoutMs: REDRAWS_MS }));

// macOS runs a download from a stand-in path, and only `security` says where it really lies.
const diskOf = async (app: string): Promise<string | undefined> => {
  const original = await Command.ask(["/usr/bin/security", "translocate-original-path", app]);
  return ON_DISK.exec(`${original}\n${app}`)?.[0];
};

const eject = async (disk: string): Promise<void> => {
  const isOut = async (): Promise<boolean> => (await Command.answer(["/usr/bin/hdiutil", "detach", disk])).isOk;
  await Pace.until(isOut, { every: 500, within: EJECTS_MS });
};

export const MacApp = {
  copy,
  diskOf,
  eject,
  forgetPermissions,
  open,
  openBehind,
  quit,
  redrawIcon,
  remove,
  show,
  uninstall,
  versionOf,
};
