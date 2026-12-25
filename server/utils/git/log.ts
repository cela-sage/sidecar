import type { GitBlameLine, GitCommitCard, GitLogFilter, GitLogPage, GitLogRow } from "../../../shared/types/git.ts";
import { shortSha } from "../../../shared/utils/text.ts";
import { Exec } from "./exec.ts";
import { Parse } from "./parse.ts";

export interface GitLogOptions {
  root: string;
  hasRemote: boolean;
  mainName?: string;
  filter: GitLogFilter;
}

export interface GitCardOptions {
  root: string;
  hasRemote: boolean;
  sha: string;
}

export interface GitBlameOptions {
  root: string;
  path: string;
  rev?: string;
}

const PAGE = 100;
const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";
const NOT_ON_ORIGIN = ["--not", "--remotes=origin"];

const branchesOf = async ({ filter, mainName, root }: GitLogOptions): Promise<string[]> => {
  if (filter.branch) return [filter.branch];
  const hasMain = !!mainName && (await Exec.holds(root, "show-ref", "--verify", "-q", `refs/heads/${mainName}`));
  return hasMain && mainName ? ["HEAD", mainName] : ["HEAD"];
};

const hashOf = async (root: string, text: string): Promise<string | undefined> => {
  if (!/^[0-9a-f]{4,40}$/i.test(text)) return undefined;
  const found = await Exec.ask({ args: ["-C", root, "rev-parse", "--verify", "-q", `${text}^{commit}`] });
  return found.isOk ? found.stdout.trim() : undefined;
};

const rowsOf = (raw: string, local: Set<string>): GitLogRow[] =>
  raw
    .split("\0")
    .filter(Boolean)
    .map((record) => {
      const [sha = "", parents = "", author = "", at = "0", subject = "", refs = ""] = record.split("\x1f");
      return {
        at: Number(at) * 1000,
        author,
        isLocal: local.has(sha),
        parents: parents.split(" ").filter(Boolean),
        refs: Parse.refsOf(refs),
        sha,
        short: shortSha(sha),
        subject,
      };
    });

const page = async (options: GitLogOptions): Promise<GitLogPage> => {
  const { filter, hasRemote, root } = options;
  const skip = filter.skip ?? 0;
  const hash = filter.text ? await hashOf(root, filter.text) : undefined;
  const branches = hash ? [hash] : await branchesOf(options);
  const words = [
    ...(filter.author ? [`--author=${filter.author}`] : []),
    ...(filter.text && !hash ? ["-i", "--fixed-strings", `--grep=${filter.text}`] : []),
  ];
  const [raw, onlyHere] = await Promise.all([
    Exec.read(
      root,
      "log",
      "-z",
      "--topo-order",
      "--decorate=short",
      `--max-count=${hash ? 1 : PAGE + 1}`,
      `--skip=${skip}`,
      "--format=%H%x1f%P%x1f%an%x1f%ct%x1f%s%x1f%D",
      ...words,
      "--end-of-options",
      ...branches,
      "--",
      ...(filter.path ? [filter.path] : []),
    ),
    hasRemote ? Exec.read(root, "rev-list", "--max-count=1000", ...branches, ...NOT_ON_ORIGIN) : Promise.resolve(""),
  ]);
  const rows = rowsOf(raw, new Set(onlyHere.split("\n").filter(Boolean)));
  return { hasMore: rows.length > PAGE, rows: rows.slice(0, PAGE) };
};

const card = async ({ hasRemote, root, sha }: GitCardOptions): Promise<GitCommitCard> => {
  const [raw, holders, onlyHere] = await Promise.all([
    Exec.read(root, "log", "-1", "--format=%H%x1f%P%x1f%an%x1f%ct%x1f%s%x1f%b", sha),
    Exec.read(root, "branch", "--contains", sha, "--format=%(refname:short)"),
    hasRemote ? Exec.read(root, "rev-list", "--max-count=1", sha, ...NOT_ON_ORIGIN) : Promise.resolve(""),
  ]);
  const [full = "", parents = "", author = "", at = "0", subject = "", body = ""] = raw.split("\x1f");
  const [first] = parents.split(" ").filter(Boolean);
  const parent = first ?? EMPTY_TREE;
  const names = await Exec.read(root, "diff", "--name-status", "-z", "-M", parent, full);
  return {
    at: Number(at) * 1000,
    author,
    body: body.trim(),
    branches: holders.split("\n").filter((one) => one && !one.startsWith("(")),
    files: Parse.nameStatus(names),
    isLocal: !!onlyHere.trim(),
    parent,
    sha: full,
    short: shortSha(full),
    subject,
  };
};

const blame = async ({ path, rev, root }: GitBlameOptions): Promise<GitBlameLine[]> => {
  const MAX_BLAME_MS = 30_000;
  const answer = await Exec.ask({
    args: ["-C", root, "blame", "--porcelain", ...(rev ? [rev] : []), "--", path],
    timeoutMs: MAX_BLAME_MS,
  });
  return answer.isOk ? Parse.blame(answer.stdout) : [];
};

export const Logs = { blame, card, page };
