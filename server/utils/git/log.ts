import type {
  GitBlameLine,
  GitCommit,
  GitCommitCard,
  GitLogFilter,
  GitLogPage,
  GitLogRow,
} from "../../../shared/types/git/log.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { shortSha } from "../../../shared/utils/text.ts";
import { Parse } from "./parse.ts";
import { Git } from "../../../lib/git.ts";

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

export interface GitRowsOptions {
  args: string[];
  hasRemote: boolean;
  revs: string[];
  root: string;
  paths?: string[];
}

interface GitRange {
  most?: number;
  range?: string;
}

const PAGE = 100;
const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";
const NOT_ON_ORIGIN = ["--not", "--remotes=origin"];

const branchesOf = async ({ filter, mainName, root }: GitLogOptions): Promise<string[]> => {
  if (filter.branch) return [filter.branch];
  const hasMain = !!mainName && (await Git.hasBranch(root, mainName));
  return hasMain && mainName ? ["HEAD", mainName] : ["HEAD"];
};

const hashOf = async (root: string, text: string): Promise<string | undefined> =>
  /^[0-9a-f]{4,40}$/i.test(text) ? Git.shaOf(root, text) : undefined;

const rowsOf = (raw: string, local: Set<string>): GitLogRow[] =>
  raw
    .split("\0")
    .filter(Boolean)
    .map((record) => {
      const [sha = "", parents = "", author = "", authored = "0", at = "0", subject = "", refs = ""] =
        record.split("\x1f");
      return {
        at: Number(at) * 1000,
        author,
        authoredAt: Number(authored) * 1000,
        isLocal: local.has(sha),
        parents: parents.split(" ").filter(Boolean),
        refs: Parse.refsOf(refs),
        sha,
        short: shortSha(sha),
        subject,
        ...filled({ tags: Parse.tagsOf(refs) }),
      };
    });

const readRows = async ({ args, hasRemote, paths = [], revs, root }: GitRowsOptions): Promise<GitLogRow[]> => {
  const [raw, onlyHere] = await Promise.all([
    Git.read(
      root,
      "log",
      "-z",
      "--topo-order",
      "--decorate=short",
      "--format=%H%x1f%P%x1f%an%x1f%at%x1f%ct%x1f%s%x1f%D",
      ...args,
      "--end-of-options",
      ...revs,
      "--",
      ...paths,
    ),
    hasRemote ? Git.read(root, "rev-list", "--max-count=1000", ...revs, ...NOT_ON_ORIGIN) : Promise.resolve(""),
  ]);
  return rowsOf(raw, new Set(onlyHere.split("\n").filter(Boolean)));
};

const commitsIn = async (root: string, { most = 100, range }: GitRange): Promise<GitCommit[]> =>
  Parse.commits(
    await Git.read(root, "log", "-z", `--max-count=${most}`, "--format=%h%x1f%s%x1f%ct", ...(range ? [range] : [])),
  );

const page = async (options: GitLogOptions): Promise<GitLogPage> => {
  const { filter, hasRemote, root } = options;
  const skip = filter.skip ?? 0;
  const hash = filter.text ? await hashOf(root, filter.text) : undefined;
  const branches = hash ? [hash] : await branchesOf(options);
  const words = [
    ...(filter.author ? [`--author=${filter.author}`] : []),
    ...(filter.text && !hash ? ["-i", "--fixed-strings", `--grep=${filter.text}`] : []),
  ];
  const rows = await readRows({
    args: [`--max-count=${hash ? 1 : PAGE + 1}`, `--skip=${skip}`, ...words],
    hasRemote,
    paths: filter.path ? [filter.path] : [],
    revs: branches,
    root,
  });
  return { hasMore: rows.length > PAGE, rows: rows.slice(0, PAGE) };
};

const card = async ({ hasRemote, root, sha }: GitCardOptions): Promise<GitCommitCard> => {
  const [raw, holders, onlyHere] = await Promise.all([
    Git.read(root, "log", "-1", "--format=%H%x1f%P%x1f%an%x1f%at%x1f%ct%x1f%s%x1f%b", sha),
    Git.read(root, "branch", "--contains", sha, "--format=%(refname:short)"),
    hasRemote ? Git.read(root, "rev-list", "--max-count=1", sha, ...NOT_ON_ORIGIN) : Promise.resolve(""),
  ]);
  const [full = "", parents = "", author = "", authored = "0", at = "0", subject = "", body = ""] = raw.split("\x1f");
  const [first] = parents.split(" ").filter(Boolean);
  const parent = first ?? EMPTY_TREE;
  const names = await Git.read(root, "diff", "--name-status", "-z", "-M", parent, full);
  return {
    at: Number(at) * 1000,
    author,
    authoredAt: Number(authored) * 1000,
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
  const answer = await Git.answer({
    args: ["-C", root, "-c", "core.quotepath=off", "blame", "--porcelain", ...(rev ? [rev] : []), "--", path],
    timeoutMs: MAX_BLAME_MS,
  });
  return answer.isOk ? Parse.blame(answer.stdout) : [];
};

export const Logs = { blame, card, commitsIn, EMPTY_TREE, hashOf, page, rows: readRows };
