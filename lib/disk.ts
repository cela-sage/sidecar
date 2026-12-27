import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { sumBy } from "es-toolkit";
import { Command } from "./command.ts";
import { Processes } from "./processes.ts";
import { Sidecar } from "./sidecar/paths.ts";

const LOOKS_MS = 10 * 60_000;
const ASIDE = "sidecar-gone-";

// Both programs go on past a folder they may not read and still fail for it, so what they printed counts.
const printed = async (...argv: string[]): Promise<string[]> =>
  (await Command.answer(argv, { timeoutMs: LOOKS_MS })).stdout.split("\n").filter(Boolean);

const heldBy = (printed: string[]): number => sumBy(printed, (line) => (Number.parseInt(line, 10) || 0) * 1024);

const bytesOf = async (paths: string[]): Promise<number> => {
  if (!paths.length) return 0;
  return heldBy(await printed("du", "-sk", ...paths));
};

const bytesOfSync = (path: string): number =>
  heldBy([spawnSync("du", ["-sk", path], { encoding: "utf8" }).stdout ?? ""]);

// Sidecar's own history of a conversation's files, also in a copy of its home that an agent tried something on.
const HISTORY = join(Sidecar.versions("*"), "[0-9a-f]".repeat(8), "tree");

const checkoutsIn = async (dir: string): Promise<string[]> => {
  const skipped = ["(", "-name", "node_modules", "-o", "-path", HISTORY, ")", "-prune"];
  return (await printed("find", dir, ...skipped, "-o", "-name", ".git", "-prune", "-print")).map(dirname);
};

// Millions of files take minutes to delete, so they leave their place at once and a program of its own deletes them.
const discard = async (path: string): Promise<void> => {
  const aside = await mkdtemp(join(tmpdir(), ASIDE));
  await rename(path, join(aside, basename(path))).catch(() => rm(path, { force: true, recursive: true }));
  spawn("/bin/rm", ["-rf", aside], { detached: true, stdio: "ignore" }).unref();
};

const isDiscarding = async (): Promise<boolean> =>
  (await Processes.list()).some(({ command }) => command.includes(ASIDE));

export const Disk = { bytesOf, bytesOfSync, checkoutsIn, discard, isDiscarding };
