import { existsSync } from "node:fs";
import { orderBy } from "es-toolkit";
import { Git } from "../../../lib/git.ts";
import type { CodeAgent, CodeBranch, CodeTree, CodeView } from "../../../shared/types/code.ts";
import type { GitChange } from "../../../shared/types/git/change.ts";
import type { GitCrew, GitPerson } from "../../../shared/types/git/person.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { plural, shortSha } from "../../../shared/utils/text.ts";
import { Status } from "../git/change/status.ts";
import { Landed } from "../git/landed.ts";
import { Makers } from "../git/maker/who.ts";
import { Parse, type GitStatus } from "../git/parse.ts";
import { Repo } from "../git/repo.ts";
import { Runs } from "../git/runs.ts";
import { Worktrees } from "../git/worktrees.ts";
import { CodeTrees, type CodeCheckout, type CodeCheckouts } from "./trees.ts";

export interface CodeBranchesAsked {
  crew: GitCrew;
  folder: string;
}

interface Ref {
  name: string;
  sha: string;
  at: number;
  authoredAt: number;
  subject: string;
  isDetached?: boolean;
}

interface Standing {
  commits: number;
  files: GitChange[];
  fork?: string;
  isConflicted?: boolean;
}

interface Asked extends CodeCheckouts {
  mains: string[];
  people: Map<string, GitPerson[]>;
}

const NEWEST = 40;
const KEPT = 400;
const GIVEN = ["refname:short", "objectname", "committerdate:unix", "authordate:unix", "subject"];
const FORMAT = `--format=${GIVEN.map((one) => `%(${one})`).join("%1f")}`;
const NOTHING: Standing = { commits: 0, files: [] };

const standings = new Map<string, Promise<Standing>>();

const refOf = (line: string): Ref => {
  const [name = "", sha = "", at = "0", authored = "0", subject = ""] = line.split("\x1f");
  return { at: Number(at) * 1000, authoredAt: Number(authored) * 1000, name, sha, subject };
};

const refsIn = async (root: string, ...flags: string[]): Promise<Ref[]> => {
  const raw = await Git.read(root, "for-each-ref", "--sort=-committerdate", FORMAT, ...flags, "refs/heads");
  return raw.split("\n").filter(Boolean).map(refOf);
};

const detachedIn = async ({ root, trees }: CodeCheckouts): Promise<Ref[]> => {
  const loose = trees.filter((one) => !one.branch).map((one) => one.head);
  if (!loose.length) return [];
  const raw = await Git.read(root, "log", "--no-walk=unsorted", "--format=%H%x1f%ct%x1f%at%x1f%s", ...loose);
  return raw
    .split("\n")
    .filter(Boolean)
    .map((line) => ({ ...refOf(`${shortSha(line)}\x1f${line}`), isDetached: true }));
};

const standsAt = async ({ mains, root }: Asked, { isDetached, name, sha }: Ref): Promise<Standing> => {
  const [fork] = ((await Git.ask(root, "merge-base", sha, ...mains)) ?? "").split("\n");
  if (!fork || fork === sha) return NOTHING;
  if (!isDetached && (await Landed.isLanded({ branch: name, root }))) return NOTHING;
  const [commits, names, isConflicted] = await Promise.all([
    Git.count(root, sha, ...mains.map((main) => `^${main}`)),
    Git.read(root, "diff", "--name-status", "-z", "-M", fork, sha),
    Git.conflict(root, mains[0] ?? fork, sha).catch(() => false),
  ]);
  return { commits, files: Parse.nameStatus(names), fork, ...filled({ isConflicted }) };
};

// What a branch holds changes only with its tip or main's, and asking git for each of many on every look would show.
const standingOf = (asked: Asked, ref: Ref): Promise<Standing> => {
  const key = [asked.root, ref.name, ref.sha, ...asked.mains].join(" ");
  const standing = standings.get(key) ?? standsAt(asked, ref);
  standings.delete(key);
  standings.set(key, standing);
  standing.catch(() => standings.delete(key));
  const [oldest] = standings.keys();
  if (oldest && standings.size > KEPT) standings.delete(oldest);
  return standing;
};

const statusOf = async ({ trees }: CodeCheckouts, { path }: CodeCheckout): Promise<GitStatus> => {
  if (!existsSync(path)) return { work: [] };
  const raw = await Git.read(path, "status", "--porcelain=v2", "--branch", "-z", "--untracked-files=all");
  return Status.work({ dir: path, raw, trees });
};

const agentAt = ({ base, people }: Asked, tree?: CodeCheckout): CodeAgent | undefined => {
  if (!tree || tree.path === base) return undefined;
  const agents = (people.get(tree.path) ?? []).filter((one) => one.isAgent);
  const { face, key, role } = agents.find((one) => one.isOnline) ?? agents[0] ?? {};
  return face && key ? { face, key, ...filled({ role }) } : undefined;
};

const mainState = ({ ahead = 0, behind = 0, work }: GitStatus): string | undefined => {
  const said = [
    { count: work.length, todo: "to commit", what: "file" },
    { count: ahead, todo: "to push", what: "commit" },
    { count: behind, todo: "to pull", what: "commit" },
  ].filter((one) => one.count);
  const [first, ...rest] = said;
  if (!first) return undefined;
  return [`${plural(first.count, first.what)} ${first.todo}`, ...rest.map((one) => `${one.count} ${one.todo}`)].join(
    ", ",
  );
};

const branchState = (commits: number, changes: number): string | undefined => {
  if (changes) return `${plural(changes, "file")} not committed`;
  return commits ? plural(commits, "commit") : undefined;
};

const treeOf = ({ folder, path }: CodeCheckout, { work }: GitStatus): CodeTree => ({
  changes: work,
  path: folder,
  root: path,
  ...filled({ landing: Runs.landingOf(path) }),
});

const isSame = (ref: Ref) => (tree: CodeCheckout) =>
  ref.isDetached ? tree.head === ref.sha && !tree.branch : tree.branch === ref.name;

const mainOf = async (asked: Asked, ref: Ref): Promise<CodeBranch> => {
  const tree = asked.trees.find(isSame(ref));
  const status: GitStatus = tree ? await statusOf(asked, tree) : { work: [] };
  const { at, name, sha } = ref;
  const fork = status.ahead ? await Git.ask(asked.root, "merge-base", `${name}@{upstream}`, sha) : undefined;
  return {
    at,
    commits: status.ahead ?? 0,
    files: [],
    isMain: true,
    name,
    sha,
    ...filled({
      behind: status.behind,
      fork: fork?.trim(),
      state: mainState(status),
      tree: tree && treeOf(tree, status),
    }),
  };
};

const branchOf = async (asked: Asked, ref: Ref): Promise<CodeBranch | undefined> => {
  const tree = asked.trees.find(isSame(ref));
  const [standing, status] = await Promise.all([standingOf(asked, ref), tree ? statusOf(asked, tree) : { work: [] }]);
  const agent = agentAt(asked, tree);
  const isHere = tree?.path === asked.root;
  if (!standing.commits && !status.work.length && !isHere) return undefined;
  const state = branchState(standing.commits, status.work.length);
  const { at, name, sha } = ref;
  return { at, name, sha, ...standing, ...filled({ agent, state, tree: tree && treeOf(tree, status) }) };
};

const withMakers = async ({ branches, crew, refs, root }: WithMakers): Promise<CodeBranch[]> => {
  const bare = new Set(branches.filter((one) => !one.agent && !one.isMain).map((one) => one.sha));
  const made = await Makers.attach({ commits: refs.filter((one) => bare.has(one.sha)), crew, root });
  const makers = new Map(made.map(({ maker, sha }) => [sha, maker]));
  return branches.map((one) => ({ ...one, ...filled({ agent: one.agent ?? makers.get(one.sha) }) }));
};

interface WithMakers {
  branches: CodeBranch[];
  crew: GitCrew;
  refs: Ref[];
  root: string;
}

const of = async ({ crew, folder }: CodeBranchesAsked): Promise<CodeView> => {
  const places = await CodeTrees.of(folder);
  if (!places) return { branches: [], folder };
  const { base, root, trees } = places;
  const [mainName, mains] = await Promise.all([Repo.mainOf(base), Landed.mainsOf(root)]);
  const [remotes, every, open, loose] = await Promise.all([
    Git.read(root, "remote"),
    refsIn(root),
    refsIn(root, ...mains.map((main) => `--no-merged=${main}`)),
    detachedIn(places),
  ]);
  const newest = new Set(open.slice(0, NEWEST).map((one) => one.name));
  const held = new Set(trees.map((one) => one.branch));
  const main = every.find((one) => one.name === mainName);
  const refs = every.filter((one) => one !== main && (newest.has(one.name) || held.has(one.name)));
  const asked: Asked = { ...places, mains, people: Worktrees.peopleAt(trees, crew.people) };
  const [first, ...others] = await Promise.all([
    main && mainOf(asked, main),
    ...[...refs, ...loose].map((ref) => branchOf(asked, ref)),
  ]);
  const shown = orderBy(
    others.flatMap((one) => one ?? []),
    [({ at }) => at],
    ["desc"],
  );
  const branches = await withMakers({ branches: [...(first ? [first] : []), ...shown], crew, refs, root });
  return { branches, folder, root, ...filled({ hasRemote: !!remotes.trim() }) };
};

export const CodeBranches = { of };
