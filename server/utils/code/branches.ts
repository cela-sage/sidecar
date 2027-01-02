import { existsSync } from "node:fs";
import { maxBy, orderBy } from "es-toolkit";
import { Git } from "../../../lib/git.ts";
import type { CodeAgent, CodeBranch, CodeRef, CodeTree, CodeView } from "../../../shared/types/code.ts";
import type { GitCrew, GitPerson } from "../../../shared/types/git/person.ts";
import { CodeKeys } from "../../../shared/utils/code.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { plural } from "../../../shared/utils/text.ts";
import { hasJob } from "../conversation/list/jobs.ts";
import { Status } from "../git/change/status.ts";
import { Landed } from "../git/landed.ts";
import { Makers } from "../git/maker/who.ts";
import type { GitStatus } from "../git/parse.ts";
import { Repo } from "../git/repo.ts";
import { gitCrewOf } from "../git/route.ts";
import { Runs } from "../git/runs.ts";
import { Worktrees } from "../git/worktrees.ts";
import { ProjectLeads } from "../project/lead.ts";
import { WorktreeBook } from "../worktree/book.ts";
import { CodeRefs, type CodeTip } from "./refs.ts";
import { CodeStandings, type CodeGap } from "./standing.ts";
import { CodeTrees, type CodeCheckout, type CodeCheckouts } from "./trees.ts";

export interface CodeBranchesAsked {
  folder: string;
  key: string;
}

interface Asked extends CodeCheckouts {
  crew: GitCrew;
  hasRemote: boolean;
  mains: string[];
  people: Map<string, GitPerson[]>;
  taken: CodeCheckout[];
  tips: CodeTip[];
  lead?: CodeAgent;
  mainName?: string;
}

interface Found {
  branch: CodeBranch;
  shas: string[];
  tip: CodeTip;
}

const NEWEST = 40;

const statusOf = async ({ trees }: CodeCheckouts, { path }: CodeCheckout): Promise<GitStatus> => {
  if (!existsSync(path)) return { work: [] };
  const raw = await Git.read(path, "status", "--porcelain=v2", "--branch", "-z", "--untracked-files=all");
  return Status.work({ dir: path, raw, trees });
};

/** Who answers for a worktree: the agent in it, or else the one Sidecar noted when it was first worked in. */
const agentAt = ({ base, crew, people }: Asked, tree?: CodeCheckout): CodeAgent | undefined => {
  if (!tree || tree.path === base) return undefined;
  const noted = new Set(WorktreeBook.of(tree.path)?.keys);
  const inside = people.get(tree.path) ?? [];
  const agents = [...inside, ...crew.people.filter((one) => noted.has(one.key))].filter((one) => one.isAgent);
  const { face, key, role } = agents.find((one) => one.isOnline) ?? agents[0] ?? {};
  return face && key ? { face, key, ...filled({ role }) } : undefined;
};

/** The user's own folder, and each worktree one of Sidecar's agents has. Any other is only a branch here. */
const takenOf = ({ base, root, trees }: CodeCheckouts, people: Asked["people"]): CodeCheckout[] =>
  trees.filter(
    ({ path }) =>
      path === base ||
      path === root ||
      WorktreeBook.isHeld(path) ||
      (people.get(path) ?? []).some((one) => one.isAgent),
  );

const leadOf = (key: string): CodeAgent | undefined => {
  const lead = ProjectLeads.lasting(CodeKeys.projectOf(key));
  return lead?.agent ? { face: lead.agent, key: lead.key, ...filled({ role: lead.seat.role }) } : undefined;
};

const mainState = (changes: number, { ahead = 0, behind = 0 }: CodeGap): string | undefined => {
  const said = [
    { count: changes, todo: "to commit", what: "file" },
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

const isOn = (tip: CodeTip) => (tree: CodeCheckout) =>
  tip.isDetached ? tree.head === tip.sha && !tree.branch : tip.kind === "local" && tree.branch === tip.name;

const gapOf = (asked: Asked, tip: CodeTip): Promise<CodeGap> | CodeGap => {
  if (!asked.hasRemote || tip.isDetached || tip.kind !== "local") return {};
  return CodeStandings.gapOf({ root: asked.root, sha: tip.sha, there: CodeRefs.thereOf({ ...asked, tip }) });
};

/** What main already holds needs no push, even where the remote never had the branch. */
const unsentOf = (commits: number, { ahead, behind }: CodeGap): CodeGap =>
  filled({ ahead: commits ? ahead : undefined, behind });

const mainOf = async (asked: Asked, tip: CodeTip): Promise<Found> => {
  const tree = asked.taken.find(isOn(tip));
  const [gap, status] = await Promise.all([gapOf(asked, tip), tree ? statusOf(asked, tree) : { work: [] }]);
  const { sha: there } = CodeRefs.thereOf({ ...asked, tip });
  const fork = gap.ahead && there ? await Git.forkOf(asked.root, there, tip.sha) : undefined;
  const { at, name, sha } = tip;
  const state = mainState(status.work.length, gap);
  return {
    branch: {
      at,
      commits: gap.ahead ?? 0,
      files: [],
      isMain: true,
      name,
      sha,
      ...gap,
      ...filled({ fork, state, tree: tree && treeOf(tree, status) }),
    },
    shas: [],
    tip,
  };
};

const branchOf = async (asked: Asked, tip: CodeTip): Promise<Found> => {
  const tree = asked.taken.find(isOn(tip));
  const [{ shas, ...standing }, gap, status] = await Promise.all([
    CodeStandings.of(asked, tip),
    gapOf(asked, tip),
    tree ? statusOf(asked, tree) : { work: [] },
  ]);
  const agent = agentAt(asked, tree);
  const state = branchState(standing.commits, status.work.length);
  const { at, name, sha } = tip;
  return {
    branch: {
      at,
      name,
      sha,
      ...standing,
      ...unsentOf(standing.commits, gap),
      ...filled({ agent, state, tree: tree && treeOf(tree, status) }),
    },
    shas,
    tip,
  };
};

const isWorthShowing = ({ agent, commits, tree }: CodeBranch, tip: CodeTip): boolean =>
  !!commits || (!!tree && (!tip.isDetached || !!tree.changes.length || !!agent));

/** A branch that holds another one whole builds on it, so only what it adds to that one is its own. */
const withBase = async (asked: Asked & { found: Found[] }, { branch, shas, tip }: Found): Promise<CodeBranch> => {
  const own = new Set(shas);
  const isKept = (one: Found): boolean => !!one.branch.tree || !!CodeRefs.thereOf({ ...asked, tip: one.tip }).sha;
  const inside = asked.found.filter((one) => one.branch.sha !== branch.sha && own.has(one.branch.sha) && isKept(one));
  const base = maxBy(inside, (one) => one.shas.length)?.branch;
  if (!base) return branch;
  const { commits, files, fork } = await CodeStandings.of({ mains: [base.sha], root: asked.root }, tip);
  const state = branchState(commits, branch.tree?.changes.length ?? 0);
  return { ...branch, base: base.name, commits, files, ...filled({ fork, state }) };
};

/** Whoever made a branch's last commit answers for it, and the project's lead for a worktree where nobody is known. */
const withMakers = async ({ crew, lead, root, tips }: Asked, branches: CodeBranch[]): Promise<CodeBranch[]> => {
  const asked = new Set(branches.filter((one) => one.commits && !one.isMain).map((one) => one.sha));
  const made = await Makers.attach({ commits: tips.filter((one) => asked.has(one.sha)), crew, root });
  const makers = new Map(made.map(({ maker, sha }) => [sha, maker]));
  return branches.map((one) => {
    const maker = makers.get(one.sha);
    const agent = one.agent ?? maker ?? (one.tree && !one.isMain ? lead : undefined);
    return { ...one, ...filled({ agent, maker }) };
  });
};

const askedOf = async ({ folder, key }: CodeBranchesAsked): Promise<Asked | undefined> => {
  const places = await CodeTrees.of(folder);
  if (!places) return undefined;
  const crew = gitCrewOf(key);
  const { base, root, trees } = places;
  const people = Worktrees.peopleAt(trees, crew.people);
  const taken = takenOf(places, people);
  const heads = taken.filter((one) => !one.branch).map((one) => one.head);
  const [mainName, mains, remotes, tips, loose] = await Promise.all([
    Repo.mainOf(base),
    Landed.mainsOf(root),
    Git.read(root, "remote"),
    CodeRefs.all(root),
    CodeRefs.loose(root, heads),
  ]);
  const hasRemote = !!remotes.trim();
  const lead = leadOf(key);
  return { ...places, crew, hasRemote, mains, people, taken, tips: [...tips, ...loose], ...filled({ lead, mainName }) };
};

const of = async (given: CodeBranchesAsked): Promise<CodeView> => {
  const { folder } = given;
  const asked = await askedOf(given);
  if (!asked) return { branches: [], folder, refs: [] };
  const { hasRemote, mainName, mains, root, taken, tips } = asked;
  const newest = new Set((await CodeRefs.openIn(root, mains)).slice(0, NEWEST));
  const held = new Set(taken.map((one) => one.branch));
  const locals = tips.filter((one) => one.kind === "local");
  const main = locals.find((one) => one.name === mainName && !one.isDetached);
  const looked = locals.filter((one) => one !== main && (one.isDetached || newest.has(one.name) || held.has(one.name)));
  const [first, ...others] = await Promise.all([
    main && mainOf(asked, main),
    ...looked.map((tip) => branchOf(asked, tip)),
  ]);
  const shown = others.filter(({ branch, tip }) => isWorthShowing(branch, tip));
  const newestFirst = orderBy(shown, [({ branch }) => branch.at], ["desc"]);
  const own = await Promise.all(newestFirst.map((one) => withBase({ ...asked, found: newestFirst }, one)));
  const branches = await withMakers(asked, [...(first ? [first.branch] : []), ...own]);
  const refs = tips.filter((one) => !one.isDetached).map(({ kind, name }) => ({ kind, name }));
  return { branches, folder, refs, root, ...filled({ hasRemote }) };
};

/** One branch or tag that the view leaves out, such as one main already holds or one of the remote's. */
const named = async (given: CodeBranchesAsked, { kind, name }: CodeRef): Promise<CodeBranch | undefined> => {
  const asked = await askedOf(given);
  const tip = asked?.tips.find((one) => one.name === name && one.kind === kind);
  if (!asked || !tip) return undefined;
  const { branch } = await branchOf(asked, tip);
  const [made] = await withMakers(asked, [branch]);
  return made;
};

/** Who answers for a worktree of this branch: whoever made its last commit while they have a job, else the lead. */
const ownerOf = async (given: CodeBranchesAsked, ref: CodeRef): Promise<string | undefined> => {
  const { agent } = (await named(given, ref)) ?? {};
  return agent && hasJob(agent.key) ? agent.key : leadOf(given.key)?.key;
};

export const CodeBranches = { named, of, ownerOf };
