import { existsSync } from "node:fs";
import { Host } from "../../../lib/claude.ts";
import { Projects } from "../../../lib/project/store.ts";
import { realOf } from "../../../lib/sidecar/paths.ts";
import { failureText } from "../../../lib/text.ts";
import { CLAUDE_GONE } from "../../../shared/utils/claude.ts";
import { ProjectFolders } from "../../../shared/utils/project/folders.ts";

export interface JobAsk {
  cwd: string;
  /** The project whose other folders it reaches too. */
  project?: string;
  /** Reaches the folders of every project. */
  isAcross?: boolean;
  args: string[];
  words?: string;
}

export type JobStart = { key?: string } | { failed: string };

const START_MS = 30_000;
const UNTRUSTED = /Added folder not trusted: (.+?)\. Leave out its --add-dir/;
// A folder's CLAUDE.md loads from beside only with this set, and a job keeps its settings where it drops its caller's environment.
const LOADS_CLAUDE_MD = JSON.stringify({ env: { CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD: "1" } });

const reachOf = ({ cwd, isAcross, project }: Pick<JobAsk, "cwd" | "isAcross" | "project">): string[] =>
  Projects.list()
    .filter(({ key }) => isAcross || key === project)
    .flatMap((one) => ProjectFolders.beside(one, cwd))
    .filter((one) => existsSync(one));

const flagsOf = (folders: string[]): string[] =>
  folders.length ? ["--settings", LOADS_CLAUDE_MD, ...folders.flatMap((one) => ["--add-dir", one])] : [];

// The "--" keeps a prompt that opens with a dash, such as a bullet list, from reading as an option.
const wordsOf = (words?: string): string[] => (words ? ["--", words] : []);

// Claude Code starts nothing over one folder the user never accepted, so that one is left out and the start tried again.
const attempt = async (ask: JobAsk, reach: string[]): Promise<JobStart> => {
  const { cwd, args, words } = ask;
  const ran = await Host.run(["--bg", ...args, ...flagsOf(reach), ...wordsOf(words)], {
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

/** Starts a background conversation in `cwd` that also reaches the other folders of its project, or of every one. */
const start = async (ask: JobAsk): Promise<JobStart> =>
  Host.installed() ? attempt(ask, reachOf(ask)) : { failed: CLAUDE_GONE };

export const Job = { reachOf, start };
