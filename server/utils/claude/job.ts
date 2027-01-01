import { existsSync } from "node:fs";
import { difference } from "es-toolkit";
import { Host } from "../../../lib/claude.ts";
import { Projects } from "../../../lib/project/store.ts";
import { FolderTrust } from "../../../lib/project/trust.ts";
import { realOf } from "../../../lib/sidecar/paths.ts";
import { failureText } from "../../../lib/text.ts";
import { CLAUDE_GONE } from "../../../shared/utils/claude.ts";
import { ProjectFolders } from "../../../shared/utils/project/folders.ts";
import { andList } from "../../../shared/utils/text.ts";
import { FolderAsks } from "../project/folder/trust.ts";
import { UninstallPass } from "../uninstall/pass.ts";
import { ClaudeDaemon } from "./daemon.ts";

export interface JobAsk {
  cwd: string;
  project?: string;
  args: string[];
  words?: string;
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

const flagsOf = (folders: string[]): string[] =>
  folders.length ? ["--settings", LOADS_CLAUDE_MD, ...folders.flatMap((one) => ["--add-dir", one])] : [];

// The "--" keeps a prompt that opens with a dash, such as a bullet list, from reading as an option.
const wordsOf = (words?: string): string[] => (words ? ["--", words] : []);

const leaveOut = (cwd: string, shut: string[]): void =>
  console.warn(`[launch] opens in ${cwd} without ${andList(shut)}, which claude does not trust yet`);

// Claude Code starts nothing over one folder the user never accepted, and each refusal costs a whole start of it.
const openOf = async (ask: JobAsk): Promise<string[]> => {
  const reach = reachOf(ask);
  const shut = await FolderTrust.shutOf([ask.cwd, ...reach]);
  const left = difference(reach, shut);
  if (left.length < reach.length) leaveOut(ask.cwd, difference(reach, left));
  FolderAsks.missed(shut);
  return left;
};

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
  leaveOut(cwd, [refused]);
  const left = reach.filter((one) => realOf(one) !== realOf(refused));
  return attempt(ask, left.length < reach.length ? left : []);
};

const start = async (ask: JobAsk): Promise<JobStart> => {
  if (!Host.installed()) return { failed: CLAUDE_GONE };
  if (UninstallPass.isOpen()) return { failed: "Sidecar is being uninstalled" };
  const [reach] = await Promise.all([openOf(ask), ClaudeDaemon.own()]);
  return attempt(ask, reach);
};

export const Job = { reachOf, start };
