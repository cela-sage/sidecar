import { existsSync } from "node:fs";
import { Host } from "../../../lib/claude.ts";
import { Projects } from "../../../lib/project/store.ts";
import { realOf } from "../../../lib/sidecar/paths.ts";
import { errorText, failureText } from "../../../lib/text.ts";
import { CLAUDE_GONE } from "../../../shared/utils/claude.ts";
import { ProjectFolders } from "../../../shared/utils/project/folders.ts";
import { GlobalConfig } from "./global-config.ts";

export interface JobAsk {
  cwd: string;
  /** The project whose other folders it reaches too. */
  project?: string;
  args: string[];
  words?: string;
  isYours?: boolean;
}

export type JobStart = { key?: string } | { failed: string };

const START_MS = 30_000;
const UNTRUSTED = /Added folder not trusted: (.+?)\. Leave out its --add-dir/;
// A folder's CLAUDE.md loads from beside only with this set, and a job keeps its settings where it drops its caller's environment.
const LOADS_CLAUDE_MD = JSON.stringify({ env: { CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD: "1" } });

const reachOf = ({ project, cwd }: Pick<JobAsk, "project" | "cwd">): string[] => {
  const home = Projects.find(project);
  return home ? ProjectFolders.beside(home, cwd).filter((one) => existsSync(one)) : [];
};

// A conversation the user started outside Sidecar keeps their global Claude config.
const flagsOf = ({ isYours }: JobAsk, folders: string[]): string[] => {
  const beside = folders.flatMap((one) => ["--add-dir", one]);
  if (!isYours && !GlobalConfig.isOn()) return [...GlobalConfig.startWithout(), ...beside];
  return folders.length ? ["--settings", LOADS_CLAUDE_MD, ...beside] : [];
};

// The "--" keeps a prompt that opens with a dash, such as a bullet list, from reading as an option.
const wordsOf = (words?: string): string[] => (words ? ["--", words] : []);

// Claude Code starts nothing over one folder the user never accepted, so that one is left out and the start tried again.
const attempt = async (ask: JobAsk, reach: string[]): Promise<JobStart> => {
  const { cwd, args, words } = ask;
  const ran = await Host.run(["--bg", ...args, ...flagsOf(ask, reach), ...wordsOf(words)], {
    cwd,
    timeoutMs: START_MS,
  }).catch((error: unknown) => ({
    failed: failureText(error),
  }));
  if (!("failed" in ran)) return { key: Host.printedKey(ran.stdout) };
  const refused = UNTRUSTED.exec(ran.failed)?.[1];
  if (!refused || !reach.length) return ran;
  console.warn(`[launch] opens in ${cwd} without ${refused}, which claude does not trust yet`);
  const left = reach.filter((one) => realOf(one) !== realOf(refused));
  return attempt(ask, left.length < reach.length ? left : []);
};

/** Starts a background conversation in `cwd` that also reaches the other folders of its project. */
const start = async (ask: JobAsk): Promise<JobStart> => {
  if (!Host.installed()) return { failed: CLAUDE_GONE };
  return attempt(ask, reachOf(ask)).catch((error: unknown) => ({ failed: errorText(error) }));
};

export const Job = { reachOf, start };
