import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { Git } from "../../../lib/git.ts";
import type { CodeChange, CodeFile } from "../../../shared/types/code.ts";
import type { GitChange } from "../../../shared/types/git/change.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Lines } from "../../../shared/utils/lines.ts";
import { Status } from "../git/change/status.ts";
import { Logs } from "../git/log.ts";
import { Parse, type GitLines } from "../git/parse.ts";

export interface CodeRange {
  rev?: string;
  to: string;
}

const MOST_BYTES = 1024 * 1024;

// Git counts no lines of a file it doesn't know yet.
const linesOf = async (path: string): Promise<GitLines | undefined> => {
  const found = await stat(path).catch(() => undefined);
  if (!found?.isFile() || found.size > MOST_BYTES) return undefined;
  const text = await readFile(path, "utf8");
  return text.includes("\0") ? undefined : { added: Lines.split(text).length, removed: 0 };
};

const uncommitted = async (root: string): Promise<CodeChange> => {
  const [raw, trees, counts] = await Promise.all([
    Git.read(root, "status", "--porcelain=v2", "--branch", "-z", "--untracked-files=all"),
    Status.treesOf(root),
    Git.ask(root, "diff", "--numstat", "-z", "-M", "HEAD"),
  ]);
  const { work } = Status.work({ dir: root, raw, trees });
  const lines = Parse.numStat(counts ?? "");
  const files = work.map(async ({ from, kind, path }): Promise<CodeFile> => ({
    kind,
    path,
    ...filled({ from }),
    ...(kind === "U" ? await linesOf(join(root, path)) : lines.get(path)),
  }));
  return { files: await Promise.all(files) };
};

const between = async (root: string, { rev, to }: CodeRange): Promise<CodeChange> => {
  const from = rev ?? (await Git.shaOf(root, `${to}^`)) ?? Logs.EMPTY_TREE;
  const [names, counts, body] = await Promise.all([
    Git.read(root, "diff", "--name-status", "-z", "-M", from, to),
    Git.read(root, "diff", "--numstat", "-z", "-M", from, to),
    rev ? "" : Git.read(root, "log", "-1", "--format=%b", to),
  ]);
  const lines = Parse.numStat(counts);
  const files = Parse.nameStatus(names).map((one: GitChange): CodeFile => ({ ...one, ...lines.get(one.path) }));
  return { files, rev: from, to, ...filled({ body: body.trim() }) };
};

const of = async (cwd: string, range?: CodeRange): Promise<CodeChange> => {
  const root = (await Git.read(cwd, "rev-parse", "--show-toplevel")).trim();
  return range ? between(root, range) : uncommitted(root);
};

export const CodeChanges = { of };
