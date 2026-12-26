import { join } from "node:path";
import { Host } from "../../../../lib/claude.ts";
import { Command, type CommandOutput } from "../../../../lib/command.ts";
import type { HomebrewOrigin } from "./find.ts";

const ANSWER_MS = 60_000;

const env = (): Record<string, string> => ({ ...Host.env(), HOMEBREW_NO_INSTALL_CLEANUP: "1" });

const ask = ({ brew }: HomebrewOrigin, ...args: string[]): Promise<CommandOutput> =>
  Command.run([brew, ...args], { env: env(), timeoutMs: ANSWER_MS });

const downloads = async (origin: HomebrewOrigin): Promise<string> =>
  join((await ask(origin, "--cache")).stdout.trim(), "downloads");

const tidy = async (origin: HomebrewOrigin): Promise<void> => {
  await ask(origin, "cleanup", "--prune=all", origin.cask);
};

const upgrade = ({ brew, cask }: HomebrewOrigin): string[] => [brew, "upgrade", "--cask", cask];

export const Homebrew = { downloads, env, tidy, upgrade };
