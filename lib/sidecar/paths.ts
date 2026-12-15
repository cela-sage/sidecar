import { existsSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isInside } from "../files.ts";

export const configRoot = (): string => process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");

export const isLiveRoot = (): boolean => resolve(configRoot()) === join(homedir(), ".claude");

// A copy of the config still names the real repos and conversations, so only the live root's server sweeps them.
export const sweepEvery = (ms: number, sweep: () => void): (() => void) => {
  if (!isLiveRoot()) return () => undefined;
  const timer = setInterval(sweep, ms);
  return () => clearInterval(timer);
};

export const plansHome = (): string => join(configRoot(), "plans");

export const expandHome = (path: string): string =>
  path === "~" || path.startsWith("~/") ? homedir() + path.slice(1) : path;

const resolveRoot = (start: string): string => {
  for (let dir = start; ; dir = dirname(dir)) {
    if (existsSync(join(dir, ".claude-plugin", "plugin.json"))) return dir;
    if (dirname(dir) === dir)
      throw new Error(`sidecar root not found above ${start}. Set SIDECAR_ROOT to the checkout.`);
  }
};

// The disk's own spelling, so a symlink or another letter case on a case-blind volume names the file it opens.
const realOf = (path: string): string => {
  try {
    return realpathSync.native(path);
  } catch {
    const parent = dirname(path);
    return parent === path ? path : join(realOf(parent), basename(path));
  }
};

export const Sidecar = {
  artifacts: (): string =>
    process.env.NOTES_ARTIFACTS ? expandHome(process.env.NOTES_ARTIFACTS) : join(configRoot(), "sidecar", "artifacts"),
  home: (): string => join(configRoot(), "sidecar"),
  // Its pages and their uploads are what the sidecar serves, and everything else in its home, the CLI's secret first, is its own.
  isPrivate: (path: string): boolean => {
    const real = realOf(resolve(path));
    const isUnder = (folder: string): boolean => isInside(realOf(folder), real);
    return isUnder(Sidecar.home()) && !isUnder(Sidecar.artifacts()) && !isUnder(Sidecar.uploads());
  },
  python: (): string => join(Sidecar.home(), "python"),
  resolveRoot,
  root: (): string => process.env.SIDECAR_ROOT || resolveRoot(dirname(fileURLToPath(import.meta.url))),
  uploads: (): string => join(Sidecar.home(), "uploads"),
};
