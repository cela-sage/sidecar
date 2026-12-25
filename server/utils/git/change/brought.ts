import { Git } from "../../../../lib/git.ts";

export interface BroughtOptions {
  root: string;
  from: string;
  to: string;
}

// What a command run in this checkout committed itself, as its reflog names it.
const MADE_HERE = /^(commit|cherry-pick|rebase|revert|am|merge)\b/;
const REFLOG_MAX = 500;

const madeHere = async (root: string): Promise<Set<string>> => {
  const raw = await Git.read(root, "log", "-g", `--max-count=${REFLOG_MAX}`, "--format=%H%x1f%gs", "HEAD");
  const rows = raw.split("\n").map((row) => row.split("\x1f"));
  return new Set(rows.flatMap(([sha = "", did = ""]) => (MADE_HERE.test(did) ? [sha] : [])));
};

/** The files that commits made elsewhere changed as HEAD moved, by a pull, a merge or a switch. */
const between = async ({ root, from, to }: BroughtOptions): Promise<Set<string>> => {
  const [raw, own] = await Promise.all([
    Git.read(root, "log", "--name-only", "--no-renames", "--format=%x1e%H", `${from}..${to}`),
    madeHere(root),
  ]);
  const commits = raw.split("\x1e").map((record) => record.split("\n").filter(Boolean));
  return new Set(commits.flatMap(([sha = "", ...paths]) => (own.has(sha) ? [] : paths)));
};

export const Brought = { between };
