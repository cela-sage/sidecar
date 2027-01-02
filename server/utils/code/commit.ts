import { basename } from "node:path";
import { Refusal } from "../../../lib/refusal.ts";
import type { CodeCommitFile } from "../../../shared/types/code.ts";
import type { GitLanding } from "../../../shared/types/git/plan.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { hashOf } from "../file/touched.ts";
import { Commits } from "../git/change/commit.ts";
import { Drafts } from "../git/change/draft.ts";
import { Stage } from "../git/change/stage.ts";
import { Repo } from "../git/repo.ts";
import { Texts } from "../git/texts.ts";
import type { GitRepo } from "../../../shared/types/git/repo.ts";

export interface CodeCommitAsked {
  cwd: string;
  files: CodeCommitFile[];
  onChange: () => void;
  sha: string;
  signal: AbortSignal;
  words: string;
}

const repoOf = async (cwd: string): Promise<GitRepo> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo") throw new Refusal("This folder is not a git repository");
  return read.repo;
};

const messageOf = async (
  { root }: GitRepo,
  { signal, words }: CodeCommitAsked,
): Promise<{ body: string; subject: string }> => {
  const [subject = "", ...rest] = words.trim().split("\n");
  if (subject) return { body: rest.join("\n").trim(), subject };
  return Drafts.of({ root, signal }).catch((error: unknown) => {
    console.error("[code] no message was written for a commit", error);
    throw new Refusal("Claude couldn't write the message, so say in a few words what changed");
  });
};

const checkSame = async ({ root, sha }: GitRepo, asked: CodeCommitAsked): Promise<void> => {
  const parts = asked.files.filter((one) => one.part);
  if (!parts.length) return;
  if (sha !== asked.sha)
    throw new Refusal("A commit landed here since you picked the lines, so look at them once more");
  for (const { part, path } of parts) {
    const now = await Texts.onDisk(root, path);
    if (!now || hashOf(now.text) !== part?.hash)
      throw new Refusal(`${basename(path)} changed since you picked its lines, so look at it once more`);
  }
};

/** Commits exactly the files and lines picked, whatever was staged before, and writes the message that was left empty. */
const make = async (asked: CodeCommitAsked): Promise<GitLanding> => {
  const { cwd, files, onChange } = asked;
  const before = await repoOf(cwd);
  const { root, sha, work } = before;
  const picked = new Map(files.map((one) => [one.path, one]));
  const on = work.filter((one) => picked.has(one.path));
  if (!on.length) throw new Refusal("None of these files has a change left to commit");
  await checkSame(before, asked);
  const off = work.filter((one) => !picked.has(one.path) && one.box !== "off");
  const namesOf = (files: typeof work): string[] => files.flatMap(({ from, path }) => (from ? [path, from] : [path]));
  if (off.length) await Stage.setFiles({ hasHead: !!sha, isOn: false, paths: namesOf(off), root });
  await Stage.setFiles({ hasHead: !!sha, isOn: true, paths: on.map((one) => one.path), root });
  for (const { from, path } of on) {
    const rows = picked.get(path)?.part?.without;
    if (rows) await Stage.setRowsNow({ isOn: false, path, root, rows, ...filled({ from }) });
  }
  const message = await messageOf(before, asked);
  const { tree = "" } = await repoOf(cwd);
  return Commits.commit({ ...message, cwd, head: sha, isAmend: false, isPush: false, onChange, tree });
};

export const CodeCommit = { make };
