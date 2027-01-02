import { Refusal } from "../../../lib/refusal.ts";
import type { GitLanding } from "../../../shared/types/git/plan.ts";
import { Commits } from "../git/change/commit.ts";
import { Drafts } from "../git/change/draft.ts";
import { Stage } from "../git/change/stage.ts";
import { Repo } from "../git/repo.ts";
import type { GitRepo } from "../../../shared/types/git/repo.ts";

export interface CodeCommitAsked {
  cwd: string;
  isPush: boolean;
  onChange: () => void;
  paths: string[];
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

/** Commits exactly the files named, whatever was staged before, and writes the message where the user left it empty. */
const make = async (asked: CodeCommitAsked): Promise<GitLanding> => {
  const { cwd, isPush, onChange, paths } = asked;
  const before = await repoOf(cwd);
  const { root, sha, work } = before;
  const picked = new Set(paths);
  const on = work.filter((one) => picked.has(one.path));
  if (!on.length) throw new Refusal("None of these files has a change left to commit");
  const off = work.filter((one) => !picked.has(one.path) && one.box !== "off");
  const namesOf = (files: typeof work): string[] => files.flatMap(({ from, path }) => (from ? [path, from] : [path]));
  if (off.length) await Stage.setFiles({ hasHead: !!sha, isOn: false, paths: namesOf(off), root });
  await Stage.setFiles({ hasHead: !!sha, isOn: true, paths: on.map((one) => one.path), root });
  const message = await messageOf(before, asked);
  const { tree = "" } = await repoOf(cwd);
  return Commits.commit({ ...message, cwd, head: sha, isAmend: false, isPush, onChange, tree });
};

export const CodeCommit = { make };
