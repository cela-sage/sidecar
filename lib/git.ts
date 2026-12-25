import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { Command, type CommandAnswer } from "./command.ts";
import { Env } from "./env.ts";

export interface GitCall {
  args: string[];
  env?: Record<string, string>;
  input?: string;
  timeoutMs?: number;
}

export interface GitSyncCall extends Pick<GitCall, "args" | "env" | "input"> {
  dir: string;
}

export interface GitUnpackOptions {
  root: string;
  commit: string;
  to: string;
}

const WAITS_MS = 20_000;
const UNPACKS_MS = 120_000;
const MOST_BYTES = 256 * 1024 * 1024;

// A push that wants a password fails here instead of hanging the server, and the poll never takes the index lock from an agent.
const envOf = (added: Record<string, string> = {}): Record<string, string> =>
  Env.inherit({ GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0", ...added });

/** Everything git said to one command, also when it refused it. */
const answer = ({ args, env, input = "", timeoutMs = WAITS_MS }: GitCall): Promise<CommandAnswer> =>
  Command.answer(["git", ...args], { env: envOf(env), input, timeoutMs });

/** What a command prints, and an error when git refuses it. */
const read = async (dir: string, ...args: string[]): Promise<string> => {
  const { isOk, stderr, stdout } = await answer({ args: ["-C", dir, ...args] });
  if (!isOk) throw new Error(`git ${args[0]} failed in ${dir}: ${stderr.trim()}`);
  return stdout;
};

const unbroken = (printed: string): string => printed.replace(/\n+$/, "");

/** What a command prints, without the line break it ends on, or nothing when git refuses it. */
const ask = async (dir: string, ...args: string[]): Promise<string | undefined> => {
  const { isOk, stdout } = await answer({ args: ["-C", dir, ...args] });
  return isOk ? unbroken(stdout) : undefined;
};

/** Whether git says yes, for a command that answers with its exit. */
const holds = async (dir: string, ...args: string[]): Promise<boolean> =>
  (await answer({ args: ["-C", dir, ...args] })).isOk;

/** The same questions for a script that has nothing else to do meanwhile. */
const sync = ({ args, dir, env, input = "" }: GitSyncCall): string =>
  execFileSync("git", ["-C", dir, ...args], {
    encoding: "utf8",
    env: Env.inherit(env),
    input,
    maxBuffer: MOST_BYTES,
    stdio: "pipe",
  });

const readSync = (dir: string, ...args: string[]): string => sync({ args, dir });

const askSync = (dir: string, ...args: string[]): string | undefined => {
  try {
    return unbroken(readSync(dir, ...args));
  } catch {
    return undefined;
  }
};

const holdsSync = (dir: string, ...args: string[]): boolean => typeof askSync(dir, ...args) === "string";

const shaOf = (dir: string, ref = "HEAD"): Promise<string | undefined> =>
  ask(dir, "rev-parse", "--verify", "-q", `${ref}^{commit}`);

const hasBranch = (dir: string, name: string): Promise<boolean> =>
  holds(dir, "show-ref", "--verify", "-q", `refs/heads/${name}`);

/** The branch checked out there, empty on a detached HEAD. */
const branchOf = async (dir: string): Promise<string> => (await read(dir, "branch", "--show-current")).trim();

const isAncestor = (dir: string, { commit, of }: { commit: string; of: string }): Promise<boolean> =>
  holds(dir, "merge-base", "--is-ancestor", commit, of);

/** The commit two branches share last. */
const forkOf = (dir: string, ...[left, right]: [string, string]): Promise<string | undefined> =>
  ask(dir, "merge-base", left, right);

/** Whether two commits can't be merged without somebody's hand, where a merge that conflicts still prints its tree. */
const conflict = async (dir: string, ...[left, right]: [string, string]): Promise<boolean> => {
  const { isOk, stderr, stdout } = await answer({ args: ["-C", dir, "merge-tree", "--write-tree", left, right] });
  if (!isOk && !stdout) throw new Error(`git merge-tree failed in ${dir}: ${stderr.trim()}`);
  return !isOk;
};

/** How many commits a range holds, and an error where git knows no such range. */
const count = async (dir: string, ...range: string[]): Promise<number> =>
  Number(await read(dir, "rev-list", "--count", ...range));

const isClean = async (dir: string): Promise<boolean> => !(await read(dir, "status", "--porcelain")).trim();

/** Writes the files of a commit into a folder that has no git of its own. */
const unpack = async ({ commit, root, to }: GitUnpackOptions): Promise<void> => {
  mkdirSync(to, { recursive: true });
  const tar = join(to, "head.tar");
  const args = ["-C", root, "archive", "--format=tar", "-o", tar, commit];
  const { isOk, stderr } = await answer({ args, timeoutMs: UNPACKS_MS });
  if (!isOk) throw new Error(`git archive failed in ${root}: ${stderr.trim()}`);
  await Command.run(["tar", "-xf", tar, "-C", to]);
  rmSync(tar);
};

/** Every git command Sidecar runs. */
export const Git = {
  answer,
  ask,
  askSync,
  branchOf,
  conflict,
  count,
  forkOf,
  hasBranch,
  holds,
  holdsSync,
  isAncestor,
  isClean,
  read,
  readSync,
  shaOf,
  sync,
  unpack,
};
