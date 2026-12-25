import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { Host } from "../../../../lib/claude.ts";
import { ClaudeDownloads, type DownloadReader } from "../download.ts";
import { Homebrew } from "./homebrew.ts";
import { claudeOrigin } from "./find.ts";

const UPDATE_MS = 10 * 60_000;

export interface UpdaterEnd {
  /** The exit code, or why it has none. */
  ended: number | string;
  /** Every line it printed. */
  said: string[];
}

export interface ClaudeUpdater {
  download: DownloadReader;
  run: () => Promise<UpdaterEnd>;
  /** What is left to clear away once the version is in. */
  tidy: () => Promise<void>;
}

const runOf = async ([program = "", ...args]: string[], env = Host.env()): Promise<UpdaterEnd> => {
  const said: string[] = [];
  const child = spawn(program, args, { env, stdio: ["ignore", "pipe", "pipe"], timeout: UPDATE_MS });
  const drained = [child.stdout, child.stderr].map((input) => {
    const lines = createInterface({ input }).on("line", (line) => line.trim() && said.push(line.trim()));
    return once(lines, "close");
  });
  const code = new Promise<number | string>((resolve) => {
    child.once("error", (error) => resolve(error.message));
    child.once("close", (exit) => resolve(exit ?? "a signal"));
  });
  const ended = await code;
  await Promise.all(drained);
  return { ended, said };
};

/** What updates this Claude Code to a version: Homebrew where it came from there, since `claude update` leaves that one alone. */
export const claudeUpdater = (version: string): ClaudeUpdater => {
  const origin = claudeOrigin();
  if (origin.kind !== "homebrew")
    return {
      download: ClaudeDownloads.ofUpdate(),
      run: () => runOf([Host.binary(), "update"]),
      tidy: async () => undefined,
    };
  return {
    download: ClaudeDownloads.ofHomebrew(Homebrew.downloads(origin), version),
    run: () => runOf(Homebrew.upgrade(origin), Homebrew.env()),
    tidy: () => Homebrew.tidy(origin),
  };
};
