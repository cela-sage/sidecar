import { partition, sortBy } from "es-toolkit";
import type {
  GitBranchList,
  GitBranchRow,
  GitCompare,
  GitCrew,
  GitLanding,
  GitPerson,
  GitRepo,
} from "../../../shared/types/git.ts";
import { shortSha } from "../../../shared/utils/text.ts";
import { Against } from "./change/against.ts";
import { Exec } from "./exec.ts";
import { Parse, type GitTreeRef } from "./parse.ts";
import { commitsWord, printed, tilde } from "./change/plan.ts";
import { Runs } from "./runs.ts";
import { Status } from "./change/status.ts";

export interface GitBranchVerb {
  repo: GitRepo;
  onChange: () => void;
}

export interface GitSwitchOptions extends GitBranchVerb {
  name: string;
}

export interface GitCreateOptions extends GitBranchVerb {
  name: string;
  from?: string;
}

export interface GitRenameOptions extends GitBranchVerb {
  name: string;
  to: string;
}

export interface GitCompareOptions {
  root: string;
  left: string;
  right: string;
}

const REMOTE = "origin/";
const FETCH_MS = 60_000;

const metaOf = (upstream: string, track: string): string => {
  if (!upstream) return "no upstream";
  if (track === "gone") return "upstream gone";
  const ahead = /ahead (\d+)/.exec(track)?.[1] ?? "0";
  const behind = /behind (\d+)/.exec(track)?.[1] ?? "0";
  return `↑${ahead} ↓${behind}`;
};

export interface BranchesHolderOptions {
  ref: GitTreeRef;
  base: string;
  people: GitPerson[];
}

const holderOf = ({ ref, base, people }: BranchesHolderOptions): GitBranchRow["holder"] => {
  const person =
    people.find((one) => one.isOnline && one.cwd === ref.path) ?? people.find((one) => one.cwd === ref.path);
  const name = person?.name;
  if (ref.path === base) {
    const tip = name ? `${name} has it checked out in the base` : "It is checked out in the base";
    return { person, tip: `${tip}, so git won't switch to it here` };
  }
  const place = tilde(ref.path);
  return {
    person,
    tip: `${name ? `${name} works in it, in ${place}` : `It is checked out in ${place}`}, so git won't switch to it here`,
  };
};

const list = async ({ crew, repo }: { crew: GitCrew; repo: GitRepo }): Promise<GitBranchList> => {
  const { root } = repo;
  const [raw, rawTrees] = await Promise.all([
    Exec.read(
      root,
      "for-each-ref",
      "--sort=-committerdate",
      "--format=%(refname)%1f%(upstream:short)%1f%(upstream:track,nobracket)",
      "refs/heads",
      "refs/remotes/origin",
    ),
    Exec.read(root, "worktree", "list", "--porcelain"),
  ]);
  const trees = Parse.worktrees(rawTrees);
  const base = trees[0]?.path ?? root;
  const rows = raw
    .split("\n")
    .filter(Boolean)
    .map((line): GitBranchRow | undefined => {
      const [ref = "", upstream = "", track = ""] = line.split("\x1f");
      if (ref.startsWith("refs/remotes/")) {
        const name = ref.slice("refs/remotes/".length);
        return name === "origin/HEAD" ? undefined : { isCurrent: false, isRemote: true, meta: "", name };
      }
      const name = ref.slice("refs/heads/".length);
      const isCurrent = !repo.isDetached && repo.label === name;
      const held = isCurrent ? undefined : trees.find((one) => one.branch === name && one.path !== root);
      return {
        holder: held && holderOf({ ref: held, base, people: crew.people }),
        isCurrent,
        isRemote: false,
        meta: metaOf(upstream, track),
        name,
      };
    })
    .filter((one): one is GitBranchRow => !!one);
  const rank = (one: GitBranchRow): number => {
    if (one.isCurrent) return 0;
    return one.name === repo.mainName ? 1 : 2;
  };
  const [remote, local] = partition(rows, (one) => one.isRemote);
  return { local: sortBy(local, [rank]), remote };
};

const stoppedByChanges = async (repo: GitRepo, title: string): Promise<GitLanding | undefined> => {
  const dirty = await Status.plain(repo.root, await Status.treesOf(repo.root));
  const count = Status.changesIn(dirty);
  if (!count) return undefined;
  return Runs.stop(repo.root, {
    intro: `${count} uncommitted ${count === 1 ? "change stands" : "changes stand"} in the way, so nothing ran. Commit them or roll them back in the working tree, and they stay yours until you do.`,
    steps: [
      {
        command: printed({ args: ["-C", repo.root, "status", "--porcelain"] }),
        label: "Check the working tree",
        mark: "bad",
        refusal: dirty,
        sub: "it has to be clean",
      },
    ],
    title,
  });
};

const switchTo = async ({ name, onChange, repo }: GitSwitchOptions): Promise<GitLanding> => {
  const { isBase, root } = repo;
  const title = `Can't switch to ${name}`;
  const isRemote = name.startsWith(REMOTE);
  const local = isRemote ? name.slice(REMOTE.length) : name;
  const trees = Parse.worktrees(await Exec.read(root, "worktree", "list", "--porcelain"));
  const held = trees.find((one) => one.branch === local && one.path !== root);
  if (held) {
    const place = tilde(held.path);
    return Runs.stop(root, {
      intro: `${local} is checked out in ${place}, and git keeps a branch in one worktree at a time, so nothing ran.`,
      steps: [
        {
          command: printed({ args: ["-C", root, "worktree", "list", "--porcelain"] }),
          label: "Check the worktrees",
          mark: "bad",
          refusal: `${local} is checked out in ${place}`,
          sub: "it can't be held elsewhere",
        },
      ],
      title,
    });
  }
  const stopped = await stoppedByChanges(repo, title);
  if (stopped) return stopped;
  const hasLocal = await Exec.holds(root, "show-ref", "--verify", "-q", `refs/heads/${local}`);
  const verb = isRemote && !hasLocal ? ["switch", "--track", name] : ["switch", local];
  return Runs.run({
    finish: async () => ({ meta: isBase ? "in the base checkout" : "in this worktree", title: `Switched to ${local}` }),
    meta: isBase ? "in the base checkout" : "in this worktree",
    onChange,
    refused: () => ({ intro: "git refused the switch, so nothing moved.", meta: "nothing changed", title }),
    root,
    steps: [
      {
        call: { args: ["-C", root, ...verb] },
        label: "Switch",
        sub: isBase ? "the base checkout" : "nothing was uncommitted",
      },
    ],
    title: "Switching",
  });
};

const create = async ({ from, name, onChange, repo }: GitCreateOptions): Promise<GitLanding> => {
  const { root, shortHead } = repo;
  const title = `Can't create ${name}`;
  if (from) {
    const stopped = await stoppedByChanges(repo, title);
    if (stopped) return stopped;
  }
  return Runs.run({
    finish: async () => ({ meta: `from ${from ?? shortHead}`, title: `Created ${name}` }),
    meta: `from ${from ?? shortHead}`,
    onChange,
    refused: () => ({ intro: "git refused the name, so nothing changed.", meta: "nothing changed", title }),
    root,
    steps: [
      {
        call: { args: ["-C", root, "switch", "-c", name, ...(from ? [from] : [])] },
        label: "Create and switch",
        sub: from ? `from ${from}` : "your changes come with it",
      },
    ],
    title: "Creating",
  });
};

const rename = ({ name, onChange, repo, to }: GitRenameOptions): GitLanding => {
  const { root } = repo;
  const title = `Can't rename ${name}`;
  return Runs.run({
    finish: async () => ({ meta: "the local branch only", title: `Renamed ${name} to ${to}` }),
    meta: "the local branch only",
    onChange,
    refused: () => ({ intro: "git refused the name, so nothing changed.", meta: "nothing changed", title }),
    root,
    steps: [{ call: { args: ["-C", root, "branch", "-m", name, to] }, label: "Rename", sub: "never forced" }],
    title: "Renaming",
  });
};

const compare = async ({ left, right, root }: GitCompareOptions): Promise<GitCompare> => {
  const found = await Exec.ask({ args: ["-C", root, "rev-parse", "--verify", "-q", `${right}^{commit}`] });
  if (!found.isOk) throw Runs.refuse(`${right} is not a branch here.`);
  const rightSha = found.stdout.trim();
  const against = await Against.of({
    isWorktree: false,
    ref: left,
    rightName: right,
    rightRef: rightSha,
    root,
    shortRight: shortSha(rightSha),
  });
  if (!against) throw Runs.refuse(`${left} and ${right} share no history.`);
  const onLeft = Number(await Exec.read(root, "rev-list", "--count", `${against.mergeBase}..${left}`));
  return {
    ...against,
    label: `${left} ⇄ ${right}`,
    left,
    right,
    rightSha,
    scope: `${commitsWord(against.total)} on ${right}, ${onLeft} on ${left}, since ${shortSha(against.mergeBase)}`,
  };
};

const update = ({ onChange, repo }: GitBranchVerb): GitLanding => {
  const { canUpdate, isDiverged, label, root, sha, upstream } = repo;
  if (isDiverged) throw Runs.refuse(`${label} and ${upstream} have both moved, so it is left alone.`);
  if (!canUpdate || !upstream) throw Runs.refuse(`${label} has no upstream to update from.`);
  const title = `Can't update ${label}`;
  return Runs.run({
    finish: async () => {
      const now = await Runs.shaOf(root, "HEAD");
      return {
        meta: now === shortSha(sha) ? `${now}, already up to date` : `${shortSha(sha)} to ${now}`,
        title: `Updated ${label}`,
      };
    },
    meta: `from ${upstream}`,
    onChange,
    refused: (_said, index) => ({
      intro: index
        ? `The fetch went through and the fast-forward did not, so ${label} did not move.`
        : "The fetch failed, so nothing moved.",
      meta: "nothing changed",
      title,
    }),
    root,
    steps: [
      { call: { args: ["-C", root, "fetch", "origin"], timeoutMs: FETCH_MS }, label: "Fetch", sub: "from origin" },
      {
        call: { args: ["-C", root, "merge", "--ff-only", upstream] },
        label: "Fast-forward",
        sub: "only a fast-forward",
      },
    ],
    title: "Updating",
  });
};

export const Branches = { compare, create, list, rename, switchTo, update };
