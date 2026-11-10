import type { GitBox, GitChange, GitCommit, GitKind, GitWorkChange } from "../../../shared/types/git.ts";

export interface GitStatus {
  branch?: string;
  sha?: string;
  upstream?: string;
  ahead?: number;
  behind?: number;
  work: GitWorkChange[];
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

const place = (out: GitStatus, xy: string, change: Omit<GitChange, "kind">): void => {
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
    if (line.startsWith("1 ")) place(out, line.slice(2, 4), { path: pathAfter(line, 8) });
    if (line.startsWith("2 ")) place(out, line.slice(2, 4), { path: pathAfter(line, 9), from: tokens[++at] });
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

export const Parse = { baseOf, commits, nameStatus, status };
