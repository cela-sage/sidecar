import type { GitBox, GitChange, GitKind, GitWorkChange } from "../../../shared/types/git/change.ts";
import type { GitBlameLine, GitCommit, GitLogRef } from "../../../shared/types/git/log.ts";
import { shortSha } from "../../../shared/utils/text.ts";

export interface GitTreeRef {
  path: string;
  head: string;
  branch?: string;
  isBare: boolean;
}

export interface GitStatus {
  branch?: string;
  sha?: string;
  upstream?: string;
  ahead?: number;
  behind?: number;
  work: GitWorkChange[];
}

export interface GitLines {
  added: number;
  removed: number;
}

const KIND_OF: Partial<Record<string, GitKind>> = { A: "A", C: "A", D: "D", M: "M", R: "R", T: "M" };

const pathAfter = (line: string, count: number): string => line.split(" ").slice(count).join(" ");

const header = (out: GitStatus, line: string): void => {
  const [, name = "", value = "", behind = ""] = line.split(" ");
  if (name === "branch.oid" && value !== "(initial)") out.sha = value;
  if (name === "branch.head" && value !== "(detached)") out.branch = value;
  if (name === "branch.upstream") out.upstream = value;
  if (name === "branch.ab") {
    out.ahead = Number(value);
    out.behind = Math.abs(Number(behind));
  }
};

const boxOf = (staged?: GitKind, unstaged?: GitKind): GitBox => {
  if (!staged) return "off";
  return unstaged ? "mix" : "on";
};

export interface ParsePlaceOptions {
  out: GitStatus;
  xy: string;
  change: Omit<GitChange, "kind">;
}

const place = ({ out, xy, change }: ParsePlaceOptions): void => {
  const staged = KIND_OF[xy[0] ?? ""];
  const unstaged = KIND_OF[xy[1] ?? ""];
  out.work.push({ ...change, box: boxOf(staged, unstaged), kind: staged ?? unstaged ?? "M" });
};

const status = (raw: string): GitStatus => {
  const out: GitStatus = { work: [] };
  const tokens = raw.split("\0");
  for (let at = 0; at < tokens.length; at++) {
    const line = tokens[at] ?? "";
    if (line.startsWith("# ")) header(out, line);
    if (line.startsWith("? ")) out.work.push({ box: "off", kind: "U", path: line.slice(2) });
    if (line.startsWith("1 ")) place({ out, xy: line.slice(2, 4), change: { path: pathAfter(line, 8) } });
    if (line.startsWith("2 "))
      place({ out, xy: line.slice(2, 4), change: { path: pathAfter(line, 9), from: tokens[++at] } });
    if (line.startsWith("u ")) out.work.push({ box: "off", kind: "M", path: pathAfter(line, 10) });
  }
  return out;
};

const nameStatus = (raw: string): GitChange[] => {
  const tokens = raw.split("\0").filter(Boolean);
  const out: GitChange[] = [];
  for (let at = 0; at < tokens.length; at += 2) {
    const letter = tokens[at]?.[0] ?? "";
    if (letter === "R") out.push({ path: tokens[at + 2] ?? "", kind: "R", from: tokens[++at] });
    else out.push({ path: tokens[at + 1] ?? "", kind: KIND_OF[letter] ?? "M" });
  }
  return out;
};

// A rename names its two paths after an empty one, and a binary file counts as dashes.
const numStat = (raw: string): Map<string, GitLines> => {
  const tokens = raw.split("\0");
  const out = new Map<string, GitLines>();
  for (let at = 0; at < tokens.length; at++) {
    const [added = "", removed = "", path] = tokens[at]?.split("\t") ?? [];
    const named = path === "" ? tokens[(at += 2)] : path;
    if (named && added !== "-") out.set(named, { added: Number(added), removed: Number(removed) });
  }
  return out;
};

const commits = (raw: string): GitCommit[] =>
  raw
    .split("\0")
    .filter(Boolean)
    .map((record) => {
      const [sha = "", subject = "", at = "0"] = record.split("\x1f");
      return { sha, subject, at: Number(at) * 1000 };
    });

// The first entry of `git worktree list --porcelain` is the checkout every other worktree was cut from.
const baseOf = (raw: string): string | undefined => {
  const [first = ""] = raw.split("\n\n");
  const lines = first.split("\n");
  if (lines.includes("bare")) return undefined;
  return lines.find((line) => line.startsWith("worktree "))?.slice("worktree ".length);
};

const worktrees = (raw: string): GitTreeRef[] =>
  raw
    .split("\n\n")
    .filter(Boolean)
    .map((block) => {
      const lines = block.split("\n");
      const value = (name: string): string | undefined =>
        lines.find((line) => line.startsWith(`${name} `))?.slice(name.length + 1);
      return {
        branch: value("branch")?.replace("refs/heads/", ""),
        head: value("HEAD") ?? "",
        isBare: lines.includes("bare"),
        path: value("worktree") ?? "",
      };
    })
    .filter((one) => one.path);

const refsOf = (raw: string): GitLogRef[] =>
  raw
    .split(", ")
    .filter((one) => one && !one.startsWith("tag: ") && one !== "origin/HEAD")
    .map((one) => {
      if (one === "HEAD") return { isHead: true, name: "HEAD" };
      return one.startsWith("HEAD -> ") ? { isHead: true, name: one.slice("HEAD -> ".length) } : { name: one };
    });

const tagsOf = (raw: string): string[] =>
  raw.split(", ").flatMap((one) => (one.startsWith("tag: ") ? one.slice("tag: ".length) : []));

const blame = (raw: string): GitBlameLine[] => {
  const known = new Map<string, GitBlameLine>();
  const out: GitBlameLine[] = [];
  let now: GitBlameLine | undefined;
  for (const line of raw.split("\n")) {
    if (line.startsWith("\t")) {
      if (now) out.push({ ...now });
      continue;
    }
    const [word = "", ...rest] = line.split(" ");
    const value = rest.join(" ");
    if (/^[0-9a-f]{40}$/.test(word)) {
      const blank = { author: "", authoredAt: 0, line: 0, path: "", sha: word, short: shortSha(word), subject: "" };
      now = known.get(word) ?? blank;
      now.line = Number(rest[0]);
      if (/^0+$/.test(word)) now.isUncommitted = true;
      known.set(word, now);
      continue;
    }
    if (!now) continue;
    if (word === "author") now.author = value;
    if (word === "author-time") now.authoredAt = Number(value) * 1000;
    if (word === "summary") now.subject = value;
    if (word === "filename") now.path = value;
  }
  return out;
};

export const Parse = { baseOf, blame, commits, nameStatus, numStat, refsOf, status, tagsOf, worktrees };
