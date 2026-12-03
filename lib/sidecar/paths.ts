import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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

export const Sidecar = {
  artifacts: (): string =>
    process.env.NOTES_ARTIFACTS ? expandHome(process.env.NOTES_ARTIFACTS) : join(configRoot(), "sidecar", "artifacts"),
  home: (): string => join(configRoot(), "sidecar"),
  python: (): string => join(Sidecar.home(), "python"),
  resolveRoot,
  root: (): string => process.env.SIDECAR_ROOT || resolveRoot(dirname(fileURLToPath(import.meta.url))),
  uploads: (): string => join(Sidecar.home(), "uploads"),
};
