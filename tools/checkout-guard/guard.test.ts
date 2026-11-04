import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const INSTALL = join(dirname(fileURLToPath(import.meta.url)), "install.ts");
const root = mkdtempSync(join(tmpdir(), "guard-"));
const [origin, shared, dev, linked] = ["origin.git", "shared", "dev", "linked"].map((name) => join(root, name)) as [
  string,
  string,
  string,
  string,
];

const git = (cwd: string, ...args: string[]): string =>
  execFileSync("git", ["-C", cwd, "-c", "user.name=t", "-c", "user.email=t@l", ...args], { encoding: "utf8" }).trim();

const tries = (cwd: string, ...args: string[]): { ok: boolean; said: string } => {
  const run = spawnSync("git", ["-C", cwd, "-c", "user.name=t", "-c", "user.email=t@l", ...args], { encoding: "utf8" });
  return { ok: run.status === 0, said: run.stderr };
};

const commit = (cwd: string, name: string): string => {
  writeFileSync(join(cwd, name), name);
  git(cwd, "add", name);
  git(cwd, "commit", "-q", "-m", name);
  return git(cwd, "rev-parse", "HEAD");
};

const guard = (...args: string[]): { status?: number; said: string } => {
  const run = spawnSync(process.execPath, ["--experimental-strip-types", INSTALL, "--repo", shared, ...args], {
    encoding: "utf8",
  });
  return { status: run.status ?? undefined, said: run.stdout + run.stderr };
};

test("the shared checkout moves only by a fast-forward to what origin has", () => {
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", origin]);
  execFileSync("git", ["clone", "-q", origin, dev]);
  git(dev, "checkout", "-q", "-b", "main");
  const first = commit(dev, "one");
  git(dev, "push", "-q", "origin", "main");
  execFileSync("git", ["clone", "-q", origin, shared]);

  assert.equal(guard().status, 0);
  assert.equal(guard("--check").status, 0);

  const second = commit(dev, "two");
  git(dev, "push", "-q", "origin", "main");
  git(shared, "fetch", "-q");
  assert.ok(tries(shared, "merge", "--ff-only", "origin/main").ok, "a fast-forward to origin is allowed");
  assert.equal(git(shared, "rev-parse", "HEAD"), second);

  const local = tries(shared, "commit", "-q", "--allow-empty", "-m", "local");
  assert.equal(local.ok, false, "a commit on the shared branch is refused");
  assert.match(local.said, /can only fast-forward to origin/);
  assert.equal(tries(shared, "reset", "-q", "--hard", first).ok, false, "a reset backwards is refused");
  assert.equal(git(shared, "rev-parse", "HEAD"), second);

  git(dev, "reset", "-q", "--hard", first);
  const rewritten = commit(dev, "other");
  git(dev, "push", "-q", "--force", "origin", "main");
  git(shared, "fetch", "-q");
  assert.equal(
    tries(shared, "reset", "-q", "--hard", "origin/main").ok,
    false,
    "a rewritten origin is not a fast-forward",
  );
  assert.equal(git(shared, "rev-parse", "HEAD"), second);
  assert.notEqual(rewritten, second);

  const third = commit(dev, "three");
  git(dev, "push", "-q", "origin", "main");
  git(shared, "fetch", "-q");
  assert.equal(tries(shared, "branch", "-f", "main", third).ok, false, "a jump over a rewrite is refused");
  assert.equal(git(shared, "rev-parse", "HEAD"), second);

  git(shared, "update-ref", "-d", "refs/remotes/origin/main");
  assert.match(tries(shared, "update-ref", "refs/heads/main", first).said, /there is no origin\/main/);
  git(shared, "fetch", "-q");
});

test("other branches and linked worktrees are free, and the guard names the main branch from any of them", () => {
  git(shared, "worktree", "add", "-q", "-b", "feature", linked, "origin/main");
  const work = tries(linked, "commit", "-q", "--allow-empty", "-m", "work");
  assert.ok(work.ok, `a branch in a linked worktree commits freely: ${work.said}`);
  const head = git(linked, "rev-parse", "HEAD");
  const moved = tries(linked, "update-ref", "refs/heads/main", head);
  assert.equal(moved.ok, false, "moving the shared branch from a linked worktree is refused too");
  assert.match(moved.said, /not on origin\/main|not a fast-forward/);
  assert.equal(git(linked, "rev-parse", "--abbrev-ref", "HEAD"), "feature");
});

test("git's own pack-refs and gc pass, and a real delete of the branch is still refused", () => {
  const before = git(shared, "rev-parse", "main");
  git(shared, "pack-refs", "--all", "--no-prune");
  const both = tries(shared, "update-ref", "-d", "refs/heads/main", before);
  assert.equal(both.ok, false, "a delete is refused when the branch is loose and packed");
  assert.match(both.said, /would delete the branch/);

  assert.ok(tries(shared, "pack-refs", "--all", "--prune").ok, "pack-refs prunes the loose branch");
  assert.ok(tries(shared, "gc", "-q").ok, "gc, which packs refs, passes");
  assert.equal(git(shared, "rev-parse", "main"), before);

  const bare = tries(shared, "update-ref", "-d", "refs/heads/main");
  assert.equal(bare.ok, false, "a delete is refused when the branch is only packed");
  assert.match(bare.said, /would delete the branch/);
  assert.equal(
    tries(shared, "update-ref", "-d", "refs/heads/main", before).ok,
    false,
    "and when it names the old value",
  );
  assert.equal(git(shared, "rev-parse", "main"), before, "the branch never moved");
});

test("the installer checks, refuses another hook, and removes only its own", () => {
  assert.equal(guard("--check").status, 0);
  assert.equal(guard("--remove").status, 0);
  assert.equal(guard("--check").status, 1);
  assert.ok(
    tries(shared, "commit", "-q", "--allow-empty", "-m", "free again").ok,
    "with no guard a commit goes through",
  );

  const hook = join(shared, ".git", "hooks", "reference-transaction");
  mkdirSync(dirname(hook), { recursive: true });
  writeFileSync(hook, "#!/bin/sh\nexit 0\n");
  chmodSync(hook, 0o755);
  const refused = guard();
  assert.equal(refused.status, 1);
  assert.match(refused.said, /another reference-transaction hook/);
  assert.equal(guard("--remove").status, 0);
  assert.equal(readFileSync(hook, "utf8"), "#!/bin/sh\nexit 0\n", "a hook that is not ours is never removed");
});
