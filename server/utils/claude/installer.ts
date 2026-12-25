import { homedir } from "node:os";
import { stripVTControlCharacters } from "node:util";
import z from "zod";
import type { ClaudeDownload } from "../../../shared/types/claude.ts";
import { CLAUDE_INSTALLER } from "../../../shared/utils/claude.ts";
import { clip } from "../../../shared/utils/text.ts";
import { Host } from "../../../lib/claude.ts";
import { Command, type CommandOutput } from "../../../lib/command.ts";
import { Env } from "../../../lib/env.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { ClaudeDownloads } from "./download.ts";

const ANSWER_MS = 30_000;
const INSTALL_MS = 15 * 60_000;
const KEPT_LINES = 3;
const KEPT_CHARS = 200;
const HTTP_ERROR = 22;

let read: (() => Promise<ClaudeDownload | undefined>) | undefined;

// external contract: node gives a process it killed a null code
const Failed = z.object({
  code: z.union([z.number(), z.string()]).nullish(),
  killed: z.boolean().optional(),
  stdout: z.string(),
  stderr: z.string(),
});

// curl rather than fetch, since it takes this Mac's proxy.
const curl = (...args: string[]): Promise<CommandOutput> =>
  Command.run(["curl", "-sSL", ...args], { env: Host.env(), timeoutMs: ANSWER_MS });

// Read whole before bash, so half a script never runs.
const script = async (): Promise<string> => {
  const url = Env.claude.installer ?? CLAUDE_INSTALLER;
  const { host } = new URL(url);
  const got = await curl("--fail-with-body", url).catch((error: unknown) => Failed.parse(error));
  const isScript = !("code" in got) && !/^\s*(<|$)/.test(got.stdout);
  if (isScript) return got.stdout;
  if (/unavailable in region/i.test(got.stdout)) throw new Refusal("Claude Code isn't available in your country yet");
  if ("code" in got && got.code !== HTTP_ERROR)
    throw new Refusal(`${host} didn't answer, so check that this Mac is online`);
  throw new Refusal(`${host} didn't hand it over, so try again in a few minutes`);
};

const failureOf = ({ code, killed, stderr, stdout }: z.output<typeof Failed>): string => {
  if (killed) return `${INSTALL_MS / 60_000} minutes went by and it still wasn't done`;
  const said = stripVTControlCharacters(stderr.trim() || stdout.trim());
  const lines = said.split(/\r?\n/).filter((line) => line.trim());
  return clip(lines.slice(-KEPT_LINES).join(" "), KEPT_CHARS) || `Claude Code's installer stopped with ${code}`;
};

/** Runs Anthropic's own installer, and throws why it did not install. */
const run = async (): Promise<void> => {
  read = undefined;
  const input = await script();
  read = ClaudeDownloads.follow({ get: async (url) => (await curl("--fail", url)).stdout, script: input });
  await Command.run(["bash", "-s"], { cwd: homedir(), env: Host.env(), input, timeoutMs: INSTALL_MS }).catch(
    (error: unknown) => {
      throw new Refusal(failureOf(Failed.parse(error)));
    },
  );
  if (!Host.installed()) throw new Refusal("Claude Code's installer finished, but left nothing on this Mac");
};

/** What the installer that runs has downloaded so far. */
const download = async (): Promise<ClaudeDownload | undefined> => read?.();

export const ClaudeInstaller = { download, run };
