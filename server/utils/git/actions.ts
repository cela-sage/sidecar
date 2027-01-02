import { resolve, sep } from "node:path";
import { createError } from "h3";
import type { GitBranchList, GitCompare } from "../../../shared/types/git/branch.ts";
import type { GitDiff, GitRows, GitTurnGroup } from "../../../shared/types/git/change.ts";
import type { GitBlameLine, GitCommitCard, GitLogFilter, GitLogPage } from "../../../shared/types/git/log.ts";
import type { GitCrew } from "../../../shared/types/git/person.ts";
import type { GitLanding } from "../../../shared/types/git/plan.ts";
import type { GitRepo, GitView } from "../../../shared/types/git/repo.ts";
import type { GitTreeDetail, GitTreeRow } from "../../../shared/types/git/tree.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Receipts } from "../conversation/receipts/turns.ts";
import { Branches } from "./branches.ts";
import { Commits, type GitCommitOptions } from "./change/commit.ts";
import { Diffs, type GitDiffOptions } from "./change/diff.ts";
import { Drafts, type GitDraft } from "./change/draft.ts";
import { Landing, type GitLandOptions } from "./change/landing.ts";
import { Logs } from "./log.ts";
import { Makers } from "./maker/who.ts";
import { Repo } from "./repo.ts";
import { Rollback, type GitRollbackOptions } from "./change/rollback.ts";
import { Runs } from "./runs.ts";
import { Stage } from "./change/stage.ts";
import { Status } from "./change/status.ts";
import { TurnGroups } from "./turns.ts";
import { Worktrees } from "./worktrees.ts";
import { Git } from "../../../lib/git.ts";

export type GitStageAsk =
  | { paths: string[]; isOn: boolean }
  | { path: string; from?: string; stamp: string; rows: GitRows; isOn: boolean }
  | { key: string; turn: number; path?: string; isOn: boolean };

export interface GitTurnsAsk {
  cwd: string;
  key: string;
}

const NO_ONE: GitCrew = { me: "", people: [] };

const view = async (cwd: string, crew: GitCrew = NO_ONE): Promise<GitView> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo") return read;
  const { planned, repo } = read;
  const standing = crew.people.length ? await Worktrees.standingOf({ crew, root: repo.root }) : undefined;
  const movesBase = planned?.facts.seat === "worktree" && !planned.block;
  const reach = standing?.count === 1 ? "it from its" : `all ${standing?.count} from their`;
  const stand = standing && {
    people: standing.people,
    text: `${standing.lead}, so the new ${repo.mainName} reaches ${reach} next command.`,
  };
  if (movesBase && stand && repo.plan) repo.plan.panel.stand = stand;
  if (movesBase && stand && repo.commitPush) repo.commitPush.panel.stand = stand;
  return { ...repo, landing: Runs.landingOf(repo.root), standing };
};

const rootOf = async (cwd: string): Promise<string> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo") throw createError({ statusCode: 404, statusMessage: "not a git repository" });
  return read.repo.root;
};

const guardPaths = (root: string, paths: (string | undefined)[]): void => {
  for (const one of paths) {
    if (!one) continue;
    const path = resolve(root, one);
    if (!path.startsWith(root + sep))
      throw createError({ statusCode: 400, statusMessage: "that path is outside the repository" });
    if (Sidecar.isPrivate(path)) throw createError({ statusCode: 403, statusMessage: "that file is Sidecar's own" });
  }
};

const guardChanges = async (root: string, paths: (string | undefined)[]): Promise<void> => {
  guardPaths(root, paths);
  if (await Status.holdsTree(root, paths))
    throw Runs.refuse("That is a worktree of this repo, not a change, so nothing ran.");
};

const diff = async ({ cwd, ...rest }: Omit<GitDiffOptions, "root"> & { cwd: string }): Promise<GitDiff> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo") throw createError({ statusCode: 404, statusMessage: "not a git repository" });
  const { root } = read.repo;
  guardPaths(root, [rest.path, rest.from]);
  const row = read.repo.work.find((one) => one.path === rest.path);
  const paths = rest.from ? [rest.path, rest.from] : [rest.path];
  const restoreCommand =
    rest.scope === "work" && row ? Rollback.commandFor({ root, isUntracked: row.kind === "U", paths }) : undefined;
  return Diffs.of({ root, ...rest, restoreCommand });
};

const fetchOrigin = async (cwd: string): Promise<void> => {
  const answer = await Git.answer({ args: ["-C", await rootOf(cwd), "fetch", "origin"], timeoutMs: 60_000 });
  if (!answer.isOk) throw createError({ statusCode: 502, statusMessage: answer.stderr.trim() || "the fetch failed" });
};

const land = (options: GitLandOptions): Promise<GitLanding> => Landing.land(options);

const closeLanding = async (cwd: string): Promise<void> => Runs.close(await rootOf(cwd));

const stage = async (cwd: string, ask: GitStageAsk): Promise<void> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo") throw createError({ statusCode: 404, statusMessage: "not a git repository" });
  const { root, sha } = read.repo;
  if ("paths" in ask) {
    await guardChanges(root, ask.paths);
    await Stage.setFiles({ hasHead: !!sha, isOn: ask.isOn, paths: ask.paths, root });
    return;
  }
  if ("turn" in ask) {
    const groups = await TurnGroups.of({ root, turns: Receipts.turnsOf(ask.key), work: read.repo.work });
    const files = groups
      .find((one) => one.turn === ask.turn)
      ?.files.filter((one) => !ask.path || one.path === ask.path);
    for (const file of files ?? []) {
      if (file.rows)
        await Stage.setRowsNow({ from: file.from, isOn: ask.isOn, path: file.path, root, rows: file.rows });
      else await Stage.setFiles({ hasHead: !!sha, isOn: ask.isOn, paths: [file.path], root });
    }
    return;
  }
  await guardChanges(root, [ask.path, ask.from]);
  await Stage.setRows({ ...ask, root });
};

const turns = async ({ cwd, key }: GitTurnsAsk): Promise<GitTurnGroup[]> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo") return [];
  return TurnGroups.of({ root: read.repo.root, turns: Receipts.turnsOf(key), work: read.repo.work });
};

const commit = (options: GitCommitOptions): Promise<GitLanding> => Commits.commit(options);

const checkAmend = (cwd: string): Promise<GitLanding | undefined> => Commits.checkAmend(cwd);

const rollback = async ({ cwd, ...rest }: GitRollbackOptions): Promise<GitLanding> => {
  await guardChanges(await rootOf(cwd), [rest.path, rest.from]);
  return Rollback.rollback({ cwd, ...rest });
};

const undo = (cwd: string): Promise<void> => Rollback.undo(cwd);

const undoCommit = (cwd: string, head: string): Promise<{ body: string; subject: string }> => Commits.undo(cwd, head);

export interface GitDraftOptions {
  cwd: string;
  signal: AbortSignal;
  why?: string;
}

const draft = async ({ cwd, signal, why }: GitDraftOptions): Promise<GitDraft> =>
  Drafts.of({ root: await rootOf(cwd), signal, why });

const repoOf = async (cwd: string): Promise<GitRepo> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo") throw createError({ statusCode: 404, statusMessage: "not a git repository" });
  return read.repo;
};

export interface GitLogPageOptions {
  cwd: string;
  filter: GitLogFilter;
  crew?: GitCrew;
}

const log = async ({ cwd, filter, crew = NO_ONE }: GitLogPageOptions): Promise<GitLogPage> => {
  const { hasRemote, mainName, root } = await repoOf(cwd);
  const page = await Logs.page({ filter, hasRemote, mainName, root });
  return { ...page, rows: await Makers.attach({ commits: page.rows, crew, root }) };
};

export interface GitCommitCardOptions {
  cwd: string;
  sha: string;
  crew?: GitCrew;
}

const commitCard = async ({ crew = NO_ONE, cwd, sha }: GitCommitCardOptions): Promise<GitCommitCard> => {
  const { hasRemote, root } = await repoOf(cwd);
  const card = await Logs.card({ hasRemote, root, sha });
  const [made = card] = await Makers.attach({ commits: [card], crew, root });
  return made;
};

export interface GitBlameFileOptions {
  cwd: string;
  path: string;
  rev?: string;
  crew?: GitCrew;
}

const blame = async ({ crew = NO_ONE, cwd, path, rev }: GitBlameFileOptions): Promise<GitBlameLine[]> => {
  const root = await rootOf(cwd);
  guardPaths(root, [path]);
  return Makers.attach({ commits: await Logs.blame({ path, rev, root }), crew, root });
};

const branches = async (cwd: string, crew: GitCrew = NO_ONE): Promise<GitBranchList> =>
  Branches.list({ crew, repo: await repoOf(cwd) });

interface GitVerbAsk {
  cwd: string;
  onChange: () => void;
}

const switchBranch = async ({ cwd, name, onChange }: GitVerbAsk & { name: string }): Promise<GitLanding> =>
  Branches.switchTo({ name, onChange, repo: await repoOf(cwd) });

const createBranch = async ({
  cwd,
  from,
  name,
  onChange,
}: GitVerbAsk & { from?: string; name: string }): Promise<GitLanding> =>
  Branches.create({ from, name, onChange, repo: await repoOf(cwd) });

const renameBranch = async ({
  cwd,
  name,
  onChange,
  to,
}: GitVerbAsk & { name: string; to: string }): Promise<GitLanding> =>
  Branches.rename({ name, onChange, repo: await repoOf(cwd), to });

const compare = async ({ cwd, left, right }: { cwd: string; left: string; right: string }): Promise<GitCompare> =>
  Branches.compare({ left, right, root: await rootOf(cwd) });

const update = async ({ cwd, onChange }: GitVerbAsk): Promise<GitLanding> =>
  Branches.update({ onChange, repo: await repoOf(cwd) });

const trees = async (cwd: string, crew: GitCrew = NO_ONE): Promise<GitTreeRow[]> => {
  const { mainName, root } = await repoOf(cwd);
  return Worktrees.list({ crew, mainName, root });
};

const treeDetail = async (cwd: string, path: string): Promise<GitTreeDetail> => {
  const { mainName, root } = await repoOf(cwd);
  const known = await Worktrees.list({ crew: NO_ONE, mainName, root });
  if (!known.some((one) => one.path === path))
    throw createError({ statusCode: 404, statusMessage: "no such worktree" });
  return Worktrees.detail({ mainName, path });
};

const removeTree = async ({
  crew = NO_ONE,
  cwd,
  onChange,
  path,
}: GitVerbAsk & { crew?: GitCrew; path: string }): Promise<GitLanding> => {
  const { mainName, root } = await repoOf(cwd);
  return Worktrees.remove({ crew, mainName, onChange, path, root });
};

export const GitTab = {
  blame,
  branches,
  checkAmend,
  closeLanding,
  commit,
  commitCard,
  compare,
  createBranch,
  diff,
  draft,
  fetch: fetchOrigin,
  land,
  log,
  removeTree,
  renameBranch,
  rollback,
  stage,
  switchBranch,
  treeDetail,
  trees,
  turns,
  undo,
  undoCommit,
  update,
  view,
};
