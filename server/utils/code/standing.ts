import { Git } from "../../../lib/git.ts";
import type { GitChange } from "../../../shared/types/git/change.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Landed } from "../git/landed.ts";
import { Parse } from "../git/parse.ts";
import type { CodeThere, CodeTip } from "./refs.ts";

/** How a branch stands beside main. `shas` are its own commits, the newest first. */
export interface CodeStanding {
  commits: number;
  files: GitChange[];
  shas: string[];
  fork?: string;
  isConflicted?: boolean;
  lag?: number;
}

export interface CodeStandingAsked {
  mains: string[];
  root: string;
}

export interface CodeGap {
  ahead?: number;
  behind?: number;
}

export interface CodeGapAsked {
  root: string;
  sha: string;
  there: CodeThere;
}

const KEPT = 400;
const NOTHING: CodeStanding = { commits: 0, files: [], shas: [] };

// What a branch holds changes only with its tip or main's, and asking git for each of many on every look would show.
const keeper = <Kept>(): ((key: string, read: () => Promise<Kept>) => Promise<Kept>) => {
  const held = new Map<string, Promise<Kept>>();
  return (key, read) => {
    const one = held.get(key) ?? read();
    held.delete(key);
    held.set(key, one);
    one.catch(() => held.delete(key));
    const [oldest] = held.keys();
    if (oldest && held.size > KEPT) held.delete(oldest);
    return one;
  };
};

const standings = keeper<CodeStanding>();
const gaps = keeper<CodeGap>();

const read = async ({ mains, root }: CodeStandingAsked, tip: CodeTip): Promise<CodeStanding> => {
  const { isDetached, kind, name, sha } = tip;
  const [fork] = ((await Git.ask(root, "merge-base", sha, ...mains)) ?? "").split("\n");
  if (!fork) return NOTHING;
  const lag = await Git.count(root, ...mains, `^${sha}`);
  const still = { ...NOTHING, ...filled({ lag }) };
  if (fork === sha) return still;
  const isBranch = kind === "local" && !isDetached;
  if (isBranch && (await Landed.isLanded({ branch: name, root }))) return still;
  const [own, names, isConflicted] = await Promise.all([
    Git.read(root, "rev-list", "--topo-order", sha, ...mains.map((main) => `^${main}`)),
    Git.read(root, "diff", "--name-status", "-z", "-M", fork, sha),
    Git.conflict(root, mains[0] ?? fork, sha).catch(() => false),
  ]);
  const shas = own.split("\n").filter(Boolean);
  return { commits: shas.length, files: Parse.nameStatus(names), fork, shas, ...filled({ isConflicted, lag }) };
};

const of = (asked: CodeStandingAsked, tip: CodeTip): Promise<CodeStanding> =>
  standings([asked.root, tip.name, tip.sha, ...asked.mains].join(" "), () => read(asked, tip));

/** What is only there. A rebase leaves every commit there with an equal here, so those don't count. */
const onlyThere = (root: string, pair: string): Promise<number> =>
  Git.count(root, "--right-only", "--cherry-pick", "--no-merges", pair);

const between = async (root: string, pair: string): Promise<CodeGap> => {
  const [ahead = 0, behind = 0] = (await Git.read(root, "rev-list", "--left-right", "--count", pair))
    .trim()
    .split("\t")
    .map(Number);
  return filled({ ahead, behind: ahead && behind ? await onlyThere(root, pair) : behind });
};

/** How far a branch is from the one on the remote. One that isn't there is ahead by what no remote has. */
const gapOf = async ({ root, sha, there }: CodeGapAsked): Promise<CodeGap> => {
  if (there.sha === sha) return {};
  const pair = `${sha}...${there.sha}`;
  if (there.sha) return gaps([root, pair].join(" "), () => between(root, pair));
  return filled({ ahead: await Git.count(root, sha, "--not", "--remotes") });
};

export const CodeStandings = { gapOf, of, onlyThere };
