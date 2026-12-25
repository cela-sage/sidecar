import { execFileSync } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readTextSafe } from "../../lib/file.ts";
import { Sidecar } from "../../lib/sidecar/paths.ts";

const PULL = /^#?(\d+)$/;
const REF = "refs/sidecar/try";

const git = (root: string, ...args: string[]): string =>
  execFileSync("git", ["-C", root, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();

const subjectOf = (root: string): string => git(root, "log", "-1", "--format=%h %s");

/** Puts a pull request or a branch in a checkout of its own. It is kept, so the next one only installs what differs. */
const fetch = (root: string, asked: string): string => {
  const code = join(Sidecar.home(), "try");
  const pull = PULL.exec(asked)?.[1];
  if (!existsSync(join(code, ".git"))) git(root, "worktree", "add", "--force", "--detach", code);
  git(code, "fetch", "--quiet", "origin", `+${pull ? `pull/${pull}/head` : asked}:${REF}`);
  git(code, "checkout", "--quiet", "--force", "--detach", REF);
  return code;
};

const pnpm = (code: string, ...args: string[]): void =>
  void execFileSync("pnpm", args, { cwd: code, stdio: "inherit" });

/** Builds a commit once, so opening it again takes seconds, and a checkout with changes of its own every time. */
const build = (code: string): void => {
  const mark = join(code, ".output-check", "commit");
  const commit = git(code, "status", "--porcelain") ? undefined : git(code, "rev-parse", "HEAD");
  if (commit && readTextSafe(mark) === commit) return;
  console.info(`building ${subjectOf(code)}`);
  rmSync(mark, { force: true });
  pnpm(code, "install", "--frozen-lockfile");
  pnpm(code, "build");
  pnpm(code, "--dir", "desktop", "build");
  if (commit) writeFileSync(mark, commit);
};

export const Branch = { build, fetch, subjectOf };
