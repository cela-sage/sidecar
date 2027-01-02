import { intersection } from "es-toolkit";
import { Github } from "../../../../lib/github.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import { Git } from "../../../../lib/git.ts";
import { Pulls } from "../../../../shared/utils/pull/index.ts";
import type { CodeOutcome, CodePull } from "../../../../shared/types/code.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { andList } from "../../../../shared/utils/text.ts";
import { Landed } from "../../git/landed.ts";
import { Repo } from "../../git/repo.ts";
import { PullLooks } from "../../pull.ts";
import { CodePulls } from "../pulls.ts";
import {
  CodeBranchPlace,
  type CodeBranchAsked,
  type CodeBranchAt,
  type CodeBranchLook,
  type CodeBranchSure,
} from "./at.ts";
import { CodeCommits } from "./commits.ts";

/** With a PR it is GitHub that merges, so what counts is the branch as it was pushed. */
interface Merging {
  at: CodeBranchAt;
  sha: string;
  pull?: CodePull;
  repo?: string;
}

interface Onto {
  at: string;
  branch: string;
  main: string;
}

const MAIN_MS = 60_000;

const catchUp = async (at: string): Promise<void> => {
  const fetched = await Git.answer({ args: ["-C", at, "fetch", "origin"], timeoutMs: MAIN_MS });
  if (fetched.isOk) await Git.ask(at, "merge", "--ff-only", "@{upstream}");
};

const ofPull = async (of: string, repo: string): Promise<void> => {
  const { isConflicted } = await PullLooks.view(of);
  if (isConflicted) throw new Refusal("It conflicts with main, so GitHub can't merge it yet");
  await PullLooks.act(of, await Github.mergeWay(repo));
  CodePulls.drop(repo);
};

const changedIn = async (at: string, ...range: string[]): Promise<string[]> =>
  (await Git.read(at, "diff", "--name-only", "-z", ...range)).split("\0").filter(Boolean);

const checked = async ({ at, branch, main }: Onto): Promise<void> => {
  if (await Git.shaOf(at, "MERGE_HEAD")) throw new Refusal(`Another merge is half done on ${main}, so finish it first`);
  const [mine, theirs] = await Promise.all([changedIn(at, "HEAD"), changedIn(at, `HEAD...${branch}`)]);
  const both = intersection(mine, theirs);
  if (both.length) throw new Refusal(`You have changes of your own in ${andList(both)}, so commit them first`);
  if (await Git.conflict(at, "HEAD", branch)) throw new Refusal(`${branch} conflicts with ${main}`);
};

/** In the folder main is on, where the user still pushes it, since main may hold commits of theirs that nobody has. */
const onto = async (asked: Onto): Promise<void> => {
  const { at, branch } = asked;
  await checked(asked);
  const args = ["-C", at, "merge", "--no-ff", "--no-edit", branch];
  const { isOk, stderr, stdout } = await Git.answer({ args, timeoutMs: MAIN_MS });
  if (isOk) return;
  await Git.ask(at, "merge", "--abort");
  throw new Refusal(`Git didn't merge it: ${(stderr || stdout).trim()}`);
};

const ontoMain = async ({ branch, main, trees }: CodeBranchAt): Promise<void> => {
  const at = trees.find((one) => one.branch === main)?.path;
  if (!at) throw new Refusal(`No folder is on ${main}, so there is nowhere to merge it`);
  await catchUp(at);
  await onto({ at, branch, main });
};

const mergingOf = async (asked: CodeBranchAsked): Promise<Merging> => {
  const at = await CodeBranchPlace.of(asked);
  const { branch, root } = at;
  const [repo, pulls] = await Promise.all([CodePulls.repoOf(root), CodePulls.of(root)]);
  const pull = pulls.find((one) => one.branch === branch);
  const pushed = pull && (await Git.shaOf(root, `refs/remotes/origin/${branch}`));
  return { at, sha: pushed ?? at.sha, ...filled({ pull, repo }) };
};

const look = async ({ key, ...asked }: CodeBranchLook): Promise<CodeOutcome> => {
  const { at, pull, sha } = await mergingOf(asked);
  const { main, root } = at;
  const to = pull?.into ?? main;
  const target = to === main ? undefined : await Git.shaOf(root, `refs/remotes/origin/${to}`);
  const into = target ? [target] : await Landed.mainsOf(root);
  const [commits, from, unsent] = await Promise.all([
    CodeCommits.read({ args: into.map((one) => `^${one}`), key, revs: [sha], root }),
    CodeCommits.leftFrom({ others: into, root, sha }),
    Git.count(root, `${sha}..${at.sha}`),
  ]);
  return { commits, from, sha, to, ...filled({ pull: pull?.number, unsent }) };
};

const run = async ({ onChange, sha, ...asked }: CodeBranchSure): Promise<void> => {
  const merging = await mergingOf(asked);
  const { at, pull, repo } = merging;
  CodeBranchPlace.demandSame(merging.sha, sha);
  if (!repo || !pull) await ontoMain(at);
  else {
    await ofPull(Pulls.nameOf({ number: pull.number, repo }), repo);
    if ((await Git.branchOf(at.base)) === (await Repo.mainOf(at.base))) await catchUp(at.base);
  }
  onChange();
};

export const CodeMerging = { look, run };
