import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { homePath, mtimeOf } from "../../../lib/file.ts";
import { Git } from "../../../lib/git.ts";
import type { GitAgainst } from "../../../shared/types/git/branch.ts";
import type { GitLast } from "../../../shared/types/git/log.ts";
import type { GitFact, GitRepo } from "../../../shared/types/git/repo.ts";
import { plural, shortSha } from "../../../shared/utils/text.ts";
import { Against } from "./change/against.ts";
import { Facts, type GitPlanFacts } from "./change/facts.ts";
import { Plan, type GitPlanned } from "./change/plan.ts";
import { Rolled } from "./change/rolled.ts";
import { Status } from "./change/status.ts";
import { Logs } from "./log.ts";
import { Parse, type GitStatus } from "./parse.ts";

export type GitRead =
  { kind: "none" } | { kind: "gone"; path: string } | { kind: "repo"; repo: GitRepo; planned?: GitPlanned };

interface Checkout {
  root: string;
  status: GitStatus;
  /** The checkout this one was cut from, or itself. */
  base?: string;
  main?: string;
  remote?: string;
  hasPrePush: boolean;
}

interface Standing {
  against?: GitAgainst;
  facts?: GitPlanFacts;
  foot?: string;
}

const RECENT = 5;
const PATHS = ["FETCH_HEAD", "hooks/pre-push", "hooks/pre-commit"].flatMap((path) => ["--git-path", path]);
const DIVERGED = "Diverged, so Update and Push are off. Rebase and merge are later parts, so nothing here moves it.";

// The repo's own default wins, so a repo on master still gets a button.
const mainOf = async (dir: string): Promise<string | undefined> => {
  const remote = await Git.answer({ args: ["-C", dir, "symbolic-ref", "--short", "-q", "refs/remotes/origin/HEAD"] });
  if (remote.isOk) return remote.stdout.trim().replace(/^origin\//, "");
  for (const name of ["main", "master"]) {
    if (await Git.hasBranch(dir, name)) return name;
  }
  return undefined;
};

const syncOf = ({ ahead = 0, behind = 0, branch, upstream }: GitStatus): Partial<GitRepo> => {
  if (!upstream || !branch) return {};
  const isDiverged = !!ahead && !!behind;
  return {
    ahead: `↑${ahead} ↓${behind}`,
    aheadTip: `${ahead} ahead of ${upstream}, ${behind} behind`,
    canUpdate: !isDiverged,
    hasUpdate: !!behind && !ahead,
    isDiverged,
  };
};

const isWorktree = ({ base, root }: Checkout): boolean => !!base && base !== root;

const factsOf = (checkout: Checkout, subject: string): GitFact[] => {
  const { base = "", root, status } = checkout;
  const isDetached = !status.branch;
  const upstream: GitFact = status.upstream
    ? { k: "upstream", v: status.upstream }
    : { isMuted: true, k: "upstream", v: isDetached ? "none, a detached HEAD has none" : "none" };
  const seat: GitFact[] = isWorktree(checkout)
    ? [
        { k: "worktree", v: root.startsWith(`${base}/`) ? root.slice(base.length + 1) : homePath(root) },
        { k: "base", v: homePath(base) },
      ]
    : [{ k: "checkout", v: homePath(root) }];
  return [...(isDetached ? [{ k: "commit", v: subject }] : []), upstream, ...seat];
};

const lastOf = async (root: string, sha: string): Promise<GitLast> => {
  const short = shortSha(sha);
  const [message, branches] = await Promise.all([
    Git.read(root, "log", "-1", "--format=%s%x1f%b"),
    Git.read(root, "branch", "-r", "--contains", short),
  ]);
  const [subject = "", body = ""] = message.split("\x1f");
  const remotes = branches
    .split("\n")
    .map((one) => one.trim())
    .filter((one) => one && !one.includes("->"));
  return { body: body.trim(), remotes, sha, short, subject: subject.trim() };
};

const logScopeOf = async ({ remote, root, status }: Checkout, facts?: GitPlanFacts): Promise<string> => {
  if (!remote) return "";
  const { ahead = 0, behind = 0, branch, sha = "", upstream } = status;
  if (!branch) return `Detached at ${shortSha(sha)}, so no branch holds these commits`;
  if (upstream && ahead && behind) {
    const fork = await Git.forkOf(root, "HEAD", upstream);
    return `${branch} and ${upstream} have both moved${fork ? ` since ${shortSha(fork)}` : ""}`;
  }
  if (upstream && behind) return `${plural(behind, "commit")} on ${upstream} ${behind === 1 ? "is" : "are"} not here`;
  if (facts?.seat === "worktree")
    return facts.commits ? `${plural(facts.commits, "commit")} would go to ${facts.main} on origin` : "Nothing to push";
  if (upstream) return ahead ? `${plural(ahead, "commit")} would go to ${upstream}` : "Nothing to push";
  const only = await Facts.onlyHere(root);
  return only === 1
    ? "No upstream, so this commit is not on origin under this name"
    : `No upstream, so none of these ${only} is on origin under this name`;
};

// A worktree stands against the branch it lands on, and any other checkout against its upstream.
const standingOf = async (checkout: Checkout): Promise<Standing> => {
  const { base, main, root, status } = checkout;
  const heads = { rightName: status.branch ?? "HEAD", root, shortRight: shortSha(status.sha ?? "") };
  if (base && main && isWorktree(checkout)) {
    const against = await Against.of({ ...heads, isWorktree: true, ref: main });
    return { against, facts: await Facts.ofWorktree({ ...checkout, against, base, main }) };
  }
  const { ahead, behind, branch, upstream } = status;
  const against = upstream ? await Against.of({ ...heads, isWorktree: false, ref: upstream }) : undefined;
  if (branch && ahead && behind) return { against, foot: DIVERGED };
  return { against, facts: await Facts.ofCheckout(checkout) };
};

const read = async (cwd: string): Promise<GitRead> => {
  if (!existsSync(cwd)) return { kind: "gone", path: cwd };
  const located = await Git.answer({ args: ["-C", cwd, "rev-parse", "--show-toplevel", ...PATHS] });
  if (!located.isOk) return { kind: "none" };
  const [root = cwd, fetchHead = "", prePush = "", preCommit = ""] = located.stdout.trim().split("\n");
  const [rawStatus, rawWorktrees, remoteAnswer, rawIndex] = await Promise.all([
    Git.read(root, "status", "--porcelain=v2", "--branch", "-z", "--untracked-files=all"),
    Git.read(root, "worktree", "list", "--porcelain"),
    Git.answer({ args: ["-C", root, "remote", "get-url", "origin"] }),
    Git.read(root, "ls-files", "-s"),
  ]);
  const trees = Parse.worktrees(rawWorktrees);
  const status = Status.work({ raw: rawStatus, dir: root, trees });
  const { branch, sha = "", upstream, work } = status;
  const base = Parse.baseOf(rawWorktrees);
  const checkout: Checkout = {
    base,
    hasPrePush: existsSync(resolve(cwd, prePush)),
    main: await mainOf(base ?? root),
    remote: remoteAnswer.isOk ? remoteAnswer.stdout.trim() : undefined,
    root,
    status,
  };
  const [last, recent] = sha
    ? await Promise.all([lastOf(root, sha), Logs.commitsIn(root, { most: RECENT })])
    : [undefined, []];
  const { against, facts, foot }: Standing = sha ? await standingOf(checkout) : {};
  const planned = facts && Plan.of(facts);
  const repo: GitRepo = {
    ...syncOf(status),
    against,
    ...(facts ? { commitPush: Plan.withCommit({ root, facts, work }) } : {}),
    facts: factsOf(checkout, last?.subject ?? ""),
    fetchedAt: checkout.remote ? mtimeOf(resolve(cwd, fetchHead)) : undefined,
    foot,
    gitPrefix: `git -C ${homePath(root)}`,
    hasPreCommit: existsSync(resolve(cwd, preCommit)),
    hasRemote: !!checkout.remote,
    isBase: !isWorktree(checkout),
    isDetached: !branch,
    kind: "repo",
    label: branch ?? `Detached at ${shortSha(sha)}`,
    last,
    logScope: sha ? await logScopeOf(checkout, facts) : "",
    mainName: checkout.main,
    plan: planned?.plan,
    recent,
    rolled: Rolled.latestOf(root),
    root,
    sha,
    shortHead: shortSha(sha),
    tree: createHash("sha1").update(rawIndex).digest("hex"),
    treeCount: trees.length,
    upstream,
    work,
  };
  return { kind: "repo", planned, repo };
};

export const Repo = { mainOf, read };
