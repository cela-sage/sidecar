import { join } from "node:path";
import { Host } from "../../../../lib/claude.ts";
import { Command, type CommandOutput } from "../../../../lib/command.ts";
import type { HomebrewOrigin } from "./find.ts";

const ANSWER_MS = 60_000;

/** Homebrew cleans up after every package now and then, which is not Sidecar's to start. */
const env = (): Record<string, string> => ({ ...Host.env(), HOMEBREW_NO_INSTALL_CLEANUP: "1" });

const ask = ({ brew }: HomebrewOrigin, ...args: string[]): Promise<CommandOutput> =>
  Command.run([brew, ...args], { env: env(), timeoutMs: ANSWER_MS });

/** The folder its downloads land in. */
const downloads = async (origin: HomebrewOrigin): Promise<string> =>
  join((await ask(origin, "--cache")).stdout.trim(), "downloads");

/** Takes the download of a version that is in out of its cache, which would keep it. */
const tidy = async (origin: HomebrewOrigin): Promise<void> => {
  await ask(origin, "cleanup", "--prune=all", origin.cask);
};

const upgrade = ({ brew, cask }: HomebrewOrigin): string[] => [brew, "upgrade", "--cask", cask];

/** Claude Code as Homebrew keeps it. */
export const Homebrew = { downloads, env, tidy, upgrade };
