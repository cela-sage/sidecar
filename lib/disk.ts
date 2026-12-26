import { spawnSync } from "node:child_process";
import { dirname } from "node:path";
import { sumBy } from "es-toolkit";
import { Command } from "./command.ts";

const LOOKS_MS = 10 * 60_000;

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

const checkoutsIn = async (dir: string): Promise<string[]> =>
  (await printed("find", dir, "-name", "node_modules", "-prune", "-o", "-name", ".git", "-prune", "-print")).map(
    dirname,
  );

export const Disk = { bytesOf, bytesOfSync, checkoutsIn };
