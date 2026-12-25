import { randomUUID } from "node:crypto";
import { rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { GitLanding } from "../../../../shared/types/git.ts";
import { Lines } from "../../../../shared/utils/lines.ts";
import { Patch } from "./patch.ts";
import { printed } from "./plan.ts";
import { Repo } from "../repo.ts";
import { Rolled, type GitKept } from "./rolled.ts";
import { Runs } from "../runs.ts";
import { Stage } from "./stage.ts";
import { Texts } from "../texts.ts";
import { Steps, type StepCall } from "../step.ts";
import { Git } from "../../../../lib/git.ts";

export interface GitRollbackOptions {
  cwd: string;
  path: string;
  from?: string;
  hunk?: { change: number; stamp: string };
}

const DONE_QUIET = "git printed nothing, which is how it says done";

const restoreCall = (root: string, paths: string[]): StepCall => ({
  args: ["-C", root, "restore", "--source=HEAD", "--staged", "--worktree", "--", ...paths],
});

const deleteCall = (root: string, path: string): StepCall => ({ args: ["--", join(root, path)], bin: "rm" });

export interface RollbackCommandForOptions {
  root: string;
  isUntracked: boolean;
  paths: string[];
}

const commandFor = ({ root, isUntracked, paths }: RollbackCommandForOptions): string =>
  isUntracked ? `rm -- ${root}/${paths[0]}` : printed(restoreCall(root, paths));

const indexEntryOf = async (root: string, path: string): Promise<GitKept["files"][number]["index"]> => {
  const listed = await Git.read(root, "ls-files", "-s", "--", path);
  const [mode, sha] = listed.trim().split(/\s+/);
  return mode && sha ? { mode, sha } : undefined;
};

export interface RollbackSnapshotOptions {
  root: string;
  paths: string[];
  label: string;
}

const snapshot = async ({ root, paths, label }: RollbackSnapshotOptions): Promise<GitKept> => {
  const files = await Promise.all(
    paths.map(async (path) => {
      const [disk, index] = await Promise.all([Texts.onDisk(root, path), indexEntryOf(root, path)]);
      return { index, path, text: disk?.text };
    }),
  );
  return { files, id: `${Date.now()}-${randomUUID().slice(0, 8)}`, label };
};

export interface RollbackFinishOptions {
  call: StepCall;
  stepLabel: string;
  sub: string;
  title: string;
}

const rollback = async ({ cwd, from, hunk, path }: GitRollbackOptions): Promise<GitLanding> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo") throw Runs.refuse("This folder is not a git repository.");
  const { repo } = read;
  const row = repo.work.find((one) => one.path === path);
  const isUntracked = row?.kind === "U";
  const label = basename(path);
  const kept = await snapshot({ root: repo.root, paths: from ? [path, from] : [path], label });
  Rolled.keep(repo.root, kept);

  const finish = async ({ call, stepLabel, sub, title }: RollbackFinishOptions): Promise<GitLanding> => {
    const landing = Runs.begin(repo.root, {
      meta: "Sidecar keeps the text",
      steps: [{ command: printed(call), label: stepLabel, mark: "todo", sub }],
      title,
    });
    const answer = await Steps.run(call);
    const said = Runs.saidBy(answer);
    if (!answer.isOk) {
      Rolled.drop(repo.root, kept.id);
      Runs.setStep({ landing, index: 0, change: { mark: "bad", refusal: said } });
      Runs.patch(landing, { at: Date.now(), isBad: true, meta: "nothing changed", phase: "stopped" });
      return landing;
    }
    Runs.setStep({ landing, index: 0, change: { answer: said || DONE_QUIET, mark: "done" } });
    const hashes = await Promise.all(
      kept.files.map(async (file) => {
        const now = await Texts.onDisk(repo.root, file.path);
        return { ...file, afterHash: now ? Rolled.hashOf(now.text) : undefined };
      }),
    );
    Rolled.keep(repo.root, { ...kept, files: hashes });
    Runs.patch(landing, {
      at: Date.now(),
      phase: "done",
      title,
      undoKind: "rollback",
      undoLabel: "Undo",
      undoTip: "Undo the roll back · ⌘Z",
    });
    return landing;
  };

  if (!hunk) {
    const paths = from ? [path, from] : [path];
    const call = isUntracked ? deleteCall(repo.root, path) : restoreCall(repo.root, paths);
    return finish({
      call,
      stepLabel: isUntracked ? "Delete the file" : "Go back to HEAD",
      sub: isUntracked ? "untracked" : "the whole file",
      title: isUntracked ? `Deleted ${path}` : `Rolled back ${path}`,
    });
  }

  const sides = await Stage.sidesOf({ from, path, root: repo.root });
  if (!sides || Stage.stampOf(sides) !== hunk.stamp) {
    Rolled.drop(repo.root, kept.id);
    throw Runs.refuse("The file changed since this was shown, so nothing was rolled back.");
  }
  const changes = Lines.changes(Lines.split(sides.head), Lines.split(sides.disk));
  const target = changes[hunk.change];
  if (!target) {
    Rolled.drop(repo.root, kept.id);
    throw Runs.refuse("That hunk is gone, so nothing was rolled back.");
  }
  const staged = Stage.stagedRows(sides, changes);
  const next = {
    new: staged.new.filter((line) => line < target.newStart || line >= target.newEnd),
    old: staged.old.filter((line) => line < target.oldStart || line >= target.oldEnd),
  };
  if (next.new.length !== staged.new.length || next.old.length !== staged.old.length) {
    await Stage.applyToIndex({
      root: repo.root,
      path,
      before: sides.index,
      after: Stage.textFor({ sides, changes, staged: next }),
    });
  }
  const patch = Patch.of({ after: sides.disk, before: sides.head, changes: [target], path });
  return finish({
    call: { args: ["-C", repo.root, "apply", "-R", "--unidiff-zero", "-"], input: patch },
    stepLabel: "Reverse the hunk",
    sub: "this hunk only",
    title: `Rolled back 1 hunk of ${path}`,
  });
};

const undo = async (cwd: string): Promise<void> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo") throw Runs.refuse("This folder is not a git repository.");
  const { root } = read.repo;
  const kept = Rolled.newestOf(root);
  if (!kept) throw Runs.refuse("There is nothing to undo.");
  for (const file of kept.files) {
    const now = await Texts.onDisk(root, file.path);
    if ((now ? Rolled.hashOf(now.text) : undefined) !== file.afterHash) {
      throw Runs.refuse("The file on disk holds work the roll back never saw, so restoring would overwrite it.");
    }
  }
  for (const file of kept.files) {
    const target = join(root, file.path);
    if (typeof file.text === "string") writeFileSync(target, file.text);
    else rmSync(target, { force: true });
    await Git.answer({
      args: file.index
        ? ["-C", root, "update-index", "--add", "--cacheinfo", `${file.index.mode},${file.index.sha},${file.path}`]
        : ["-C", root, "update-index", "--force-remove", "--", file.path],
    });
  }
  Rolled.drop(root, kept.id);
  Runs.close(root);
};

export const Rollback = { commandFor, rollback, undo };
