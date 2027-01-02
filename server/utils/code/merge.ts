import { intersection } from "es-toolkit";
import { Github } from "../../../lib/github.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { Git } from "../../../lib/git.ts";
import { Pulls } from "../../../shared/utils/pull/index.ts";
import { andList } from "../../../shared/utils/text.ts";
import { Repo } from "../git/repo.ts";
import { PullLooks } from "../pull.ts";
import { CodePulls } from "./pulls.ts";
import { CodeTrees, type CodeCheckouts } from "./trees.ts";

export interface CodeMergeAsked {
  branch: string;
  folder: string;
  onChange: () => void;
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

const ontoMain = async (places: CodeCheckouts, branch: string): Promise<void> => {
  const main = (await Repo.mainOf(places.base)) ?? "main";
  const at = places.trees.find((one) => one.branch === main)?.path;
  if (!at) throw new Refusal(`No folder is on ${main}, so switch to it first`);
  await catchUp(at);
  await onto({ at, branch, main });
};

const run = async ({ branch, folder, onChange }: CodeMergeAsked): Promise<void> => {
  const places = await CodeTrees.of(folder);
  if (!places) throw new Refusal("This folder is not a git repository");
  const { base, root } = places;
  const [repo, pulls] = await Promise.all([CodePulls.repoOf(root), CodePulls.of(root)]);
  const pull = pulls.find((one) => one.branch === branch);
  if (!repo || !pull) await ontoMain(places, branch);
  else {
    await ofPull(Pulls.nameOf({ number: pull.number, repo }), repo);
    if ((await Git.branchOf(base)) === (await Repo.mainOf(base))) await catchUp(base);
  }
  onChange();
};

export const CodeMerging = { run };
