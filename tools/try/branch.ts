import { execFileSync } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readTextSafe } from "../../lib/file.ts";
import { Sidecar } from "../../lib/sidecar/paths.ts";
import { Git } from "../../lib/git.ts";

const PULL = /^#?(\d+)$/;
const REF = "refs/sidecar/try";

const subjectOf = (root: string): string => Git.readSync(root, "log", "-1", "--format=%h %s").trim();

/** Puts a pull request or a branch in a checkout of its own. It is kept, so the next one only installs what differs. */
const fetch = (root: string, asked: string): string => {
  const code = join(Sidecar.home(), "try");
  const pull = PULL.exec(asked)?.[1];
  if (!existsSync(join(code, ".git"))) Git.readSync(root, "worktree", "add", "--force", "--detach", code);
  Git.readSync(code, "fetch", "--quiet", "origin", `+${pull ? `pull/${pull}/head` : asked}:${REF}`);
  Git.readSync(code, "checkout", "--quiet", "--force", "--detach", REF);
  return code;
};

const pnpm = (code: string, ...args: string[]): void =>
  void execFileSync("pnpm", args, { cwd: code, stdio: "inherit" });

/** Builds a commit once, so opening it again takes seconds, and a checkout with changes of its own every time. */
const build = (code: string): void => {
  const mark = join(code, ".output-check", "commit");
  const commit = Git.askSync(code, "status", "--porcelain") ? undefined : Git.askSync(code, "rev-parse", "HEAD");
  if (commit && readTextSafe(mark) === commit) return;
  console.info(`building ${subjectOf(code)}`);
  rmSync(mark, { force: true });
  pnpm(code, "install", "--frozen-lockfile");
  pnpm(code, "build");
  pnpm(code, "--dir", "desktop", "build");
  if (commit) writeFileSync(mark, commit);
};

export const Branch = { build, fetch, subjectOf };
