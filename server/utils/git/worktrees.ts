import { existsSync } from "node:fs";
import type {
  GitCrew,
  GitLanding,
  GitPanel,
  GitPerson,
  GitStanding,
  GitStep,
  GitTreeDetail,
  GitTreeRemoval,
  GitTreeRow,
} from "../../../shared/types/git.ts";
import { Exec } from "./exec.ts";
import { Parse, type GitTreeRef } from "./parse.ts";
import { commitsWord, printed, tilde } from "./change/plan.ts";
import { Runs } from "./runs.ts";
import { Status } from "./change/status.ts";

export interface GitTreesOptions {
  root: string;
  mainName?: string;
  crew: GitCrew;
}

export interface GitTreeRemoveOptions extends GitTreesOptions {
  path: string;
  onChange: () => void;
}

interface TreeFacts {
  ref: GitTreeRef;
  base: string;
  root: string;
  isBase: boolean;
  person?: GitPerson;
  status: string;
  ahead: number;
  isLanded: boolean;
  isHeld: boolean;
  mainName?: string;
}

type Refusal = Pick<GitStep, "command" | "label" | "refusal" | "sub"> & { intro: string; tip: string };

const count = (amount: number, one: string): string => `${amount} ${one}${amount === 1 ? "" : "s"}`;

const refsOf = async (root: string): Promise<GitTreeRef[]> => (await Status.treesOf(root)).filter((one) => !one.isBare);

const shownOf = (path: string, base: string): string =>
  path.startsWith(`${base}/`) ? path.slice(base.length + 1) : tilde(path);

const peopleAt = (refs: GitTreeRef[], people: GitPerson[]): Map<string, GitPerson[]> => {
  const longestFirst = [...refs].sort((a, b) => b.path.length - a.path.length);
  const out = new Map<string, GitPerson[]>();
  for (const person of people) {
    const home = longestFirst.find((one) => person.cwd === one.path || person.cwd.startsWith(`${one.path}/`));
    if (home) out.set(home.path, [...(out.get(home.path) ?? []), person]);
  }
  return out;
};

const pickOne = (people: GitPerson[] = []): GitPerson | undefined => people.find((one) => one.isOnline) ?? people[0];

const whoOf = (person: GitPerson): string => person.name ?? "A conversation";

const standingOf = async ({ crew, root }: Omit<GitTreesOptions, "mainName">): Promise<GitStanding | undefined> => {
  const refs = await refsOf(root);
  const [base] = refs;
  if (!base) return undefined;
  const others = crew.people.filter((one) => one.key !== crew.me);
  const placed = peopleAt(refs, others);
  const inBase = placed.get(base.path) ?? [];
  const cut = refs.slice(1).flatMap((one) => (one.path === root ? [] : (placed.get(one.path) ?? [])));
  const people = [
    ...inBase.map((one) => ({ ...one, tip: `${whoOf(one)} runs in this checkout` })),
    ...cut.map((one) => ({ ...one, tip: `${whoOf(one)}'s worktree was cut from it` })),
  ];
  if (!people.length) return undefined;
  const leads = [
    ...(inBase.length
      ? [`${count(inBase.length, "conversation")} ${inBase.length === 1 ? "runs" : "run"} in this checkout`]
      : []),
    ...(cut.length ? [`${count(cut.length, "worktree")} ${cut.length === 1 ? "was" : "were"} cut from it`] : []),
  ];
  return { count: people.length, lead: leads.join(" and "), people };
};

export interface WorktreesIsHeldOnABranchOptions {
  root: string;
  ref: GitTreeRef;
  isLanded: boolean;
}

const isHeldOnABranch = async ({ root, ref, isLanded }: WorktreesIsHeldOnABranchOptions): Promise<boolean> => {
  if (ref.branch || isLanded) return true;
  return !!(await Exec.read(root, "for-each-ref", "--contains", ref.head, "refs/heads")).trim();
};

const aheadOf = async (root: string, range: string): Promise<number> =>
  Number(await Exec.read(root, "rev-list", "--count", range));

const factsOf = async ({ crew, mainName, root }: GitTreesOptions): Promise<TreeFacts[]> => {
  const refs = await refsOf(root);
  const placed = peopleAt(refs, crew.people);
  const base = refs[0]?.path ?? root;
  return Promise.all(
    refs.map(async (ref, index): Promise<TreeFacts> => {
      const isThere = existsSync(ref.path);
      const [status, isLanded, ahead] = await Promise.all([
        isThere ? Status.plain(ref.path, refs) : Promise.resolve(""),
        mainName ? Exec.holds(root, "merge-base", "--is-ancestor", ref.head, mainName) : Promise.resolve(false),
        mainName ? aheadOf(root, `${mainName}..${ref.head}`) : Promise.resolve(0),
      ]);
      return {
        ahead,
        base,
        isBase: index === 0,
        isHeld: await isHeldOnABranch({ root, ref, isLanded }),
        isLanded,
        mainName,
        person: pickOne(placed.get(ref.path)),
        ref,
        root,
        status,
      };
    }),
  );
};

const refusalOf = (facts: TreeFacts): Refusal | undefined => {
  const { ahead, isHeld, person, ref, status } = facts;
  const changes = Status.changesIn(status);
  if (person?.isOnline) {
    const who = whoOf(person);
    return {
      command: `${tilde(ref.path)} · ${person.key}`,
      intro: `${who} is online in it, and removing it would pull the folder out from under the conversation, so nothing ran.`,
      label: "Check the conversations",
      refusal: `${who} is online here`,
      sub: "none can be online",
      tip: `${who} is online here, so it can't be removed · press to see why`,
    };
  }
  if (changes) {
    return {
      command: printed({ args: ["-C", ref.path, "status", "--porcelain"] }),
      intro: `It has ${count(changes, "uncommitted change")}, and removing it would lose them, so nothing ran.`,
      label: "Check the worktree",
      refusal: status,
      sub: "it has to be clean",
      tip: `It has ${count(changes, "uncommitted change")} · press to see why`,
    };
  }
  if (isHeld) return undefined;
  const short = ref.head.slice(0, 7);
  return {
    command: printed({ args: ["-C", facts.root, "for-each-ref", "--contains", short, "refs/heads"] }),
    intro: `${commitsWord(ahead)} of it ${ahead === 1 ? "is" : "are"} on no branch, and removing it would lose ${ahead === 1 ? "it" : "them"}, so nothing ran.`,
    label: "Check its commits",
    refusal: `no branch holds ${short}`,
    sub: "a branch has to hold them",
    tip: `${commitsWord(ahead)} on no branch · press to see why`,
  };
};

const removeCall = ({ base, ref }: TreeFacts): { args: string[] } => ({
  args: ["-C", base, "worktree", "remove", ref.path],
});

const whatStays = ({ ahead, isLanded, mainName, ref }: TreeFacts): Pick<GitPanel, "intro" | "meta"> => {
  const short = ref.head.slice(0, 7);
  const main = mainName ?? "main";
  const commits = commitsWord(ahead);
  if (isLanded) {
    return {
      intro: `Everything in it is on ${main} and it has no changes, so nothing is lost. The folder goes and the branch stays.`,
      meta: ref.branch ? `the branch stays at ${short}` : `${short} stays in the repo`,
    };
  }
  if (!ref.branch) {
    return {
      intro: `It has no changes and another branch holds its ${commits}, so nothing is lost. The folder goes.`,
      meta: `${short} stays on another branch`,
    };
  }
  return {
    intro: `It has no changes, so nothing is lost. The folder goes and ${ref.branch} stays with its ${commits} not on ${main}.`,
    meta: `${ref.branch} stays with ${commits} not on ${main}`,
  };
};

const armedPanel = (facts: TreeFacts): GitPanel => {
  const { base, ref } = facts;
  return {
    ...whatStays(facts),
    steps: [{ command: printed(removeCall(facts)), label: "Remove the worktree", mark: "todo", sub: "never forced" }],
    title: `Remove ${shownOf(ref.path, base)}`,
  };
};

const removalOf = (facts: TreeFacts): GitTreeRemoval | undefined => {
  if (facts.isBase) return undefined;
  const refusal = refusalOf(facts);
  if (refusal) return { canRemove: false, tip: refusal.tip };
  const panel = armedPanel(facts);
  const tip = facts.isLanded ? "Removes the folder, the branch stays" : `Removes the folder, ${panel.meta}`;
  return { canRemove: true, panel, tip };
};

const rowOf = (facts: TreeFacts, isOnly: boolean): GitTreeRow => {
  const { ahead, base, isBase, isLanded, mainName, person, ref, root, status } = facts;
  const changes = Status.changesIn(status);
  const isHere = ref.path === root;
  const stateOf = (): string => {
    if (isBase) return ref.branch ? `on ${ref.branch}` : "detached";
    return isLanded ? "Landed" : `${ahead} not landed`;
  };
  const subOf = (): string => {
    if (isOnly) return "the only checkout";
    if (isBase) return "base checkout";
    return isHere ? "this conversation" : `cut from ${mainName ?? "main"}`;
  };
  return {
    branch: ref.branch ?? `detached at ${ref.head.slice(0, 7)}`,
    changes: changes ? count(changes, "change") : "clean",
    isHere,
    isLanded,
    path: ref.path,
    person,
    removal: removalOf(facts),
    shown: shownOf(ref.path, base),
    state: stateOf(),
    sub: subOf(),
  };
};

const list = async (options: GitTreesOptions): Promise<GitTreeRow[]> => {
  const all = await factsOf(options);
  return all.map((one) => rowOf(one, all.length === 1));
};

const detail = async ({ mainName, path }: { mainName?: string; path: string }): Promise<GitTreeDetail> => {
  const MAX_COMMITS = 100;
  const raw = await Exec.read(path, "status", "--porcelain=v2", "--branch", "-z", "--untracked-files=all");
  const changes = Status.work({ raw, dir: path, trees: await Status.treesOf(path) }).work;
  if (!mainName) return { changes, commits: [], path, total: 0 };
  const range = `${mainName}..HEAD`;
  const [log, total] = await Promise.all([
    Exec.read(path, "log", "-z", `--max-count=${MAX_COMMITS}`, "--format=%h%x1f%s%x1f%ct", range),
    Exec.read(path, "rev-list", "--count", range),
  ]);
  return { changes, commits: Parse.commits(log), path, total: Number(total) };
};

const remove = async ({ onChange, path, ...options }: GitTreeRemoveOptions): Promise<GitLanding> => {
  const all = await factsOf(options);
  const facts = all.find((one) => one.ref.path === path);
  if (!facts || facts.isBase) throw Runs.refuse("That worktree can't be removed from here.");
  const { base, ref, root } = facts;
  const shown = shownOf(ref.path, base);
  const refusal = refusalOf(facts);
  if (refusal) {
    const { command, intro, label, refusal: said, sub } = refusal;
    return Runs.stop(root, {
      intro,
      steps: [{ command, label, mark: "bad", refusal: said, sub }],
      title: `Can't remove ${shown}`,
    });
  }
  return Runs.run({
    finish: async () => ({
      meta: ref.branch ? `the branch ${ref.branch} stays` : "the commit stays in the repo",
      title: `Removed ${shown}`,
    }),
    lock: base,
    meta: "the branch stays",
    onChange,
    refused: () => ({
      intro: "git refused to remove it, so the folder is still there.",
      meta: "nothing changed",
      title: `Can't remove ${shown}`,
    }),
    root,
    steps: [{ call: removeCall(facts), label: "Remove the worktree", sub: "never forced" }],
    title: "Removing",
  });
};

export const Worktrees = { detail, list, remove, standingOf };
