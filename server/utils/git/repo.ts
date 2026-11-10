import { createHash } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import type { GitAgainst, GitCommitPush, GitFact, GitLast, GitRepo, GitWorkChange } from "../../../shared/types/git.ts";
import { Exec } from "./exec.ts";
import { Parse, type GitStatus } from "./parse.ts";
import {
  Plan,
  commitsWord,
  printed,
  tilde,
  type GitPlanFacts,
  type GitPlanned,
  type GitWorktreeFacts,
} from "./plan.ts";
import { Rolled } from "./rolled.ts";

export type GitRead =
  { kind: "none" } | { kind: "gone"; path: string } | { kind: "repo"; repo: GitRepo; planned?: GitPlanned };

interface CompareOptions {
  root: string;
  ref: string;
  rightName: string;
  shortHead: string;
  isWorktree: boolean;
}

interface WorktreeFactsOptions {
  root: string;
  base: string;
  main: string;
  status: GitStatus;
  against?: GitAgainst;
  remote?: string;
  hasPrePush: boolean;
}

const short = (sha: string): string => sha.slice(0, 7);

// The repo's own default wins, so a repo on master still gets a button.
const mainOf = async (dir: string): Promise<string | undefined> => {
  const remote = await Exec.ask({ args: ["-C", dir, "symbolic-ref", "--short", "-q", "refs/remotes/origin/HEAD"] });
  if (remote.isOk) return remote.stdout.trim().replace(/^origin\//, "");
  for (const name of ["main", "master"]) {
    if (await Exec.holds(dir, "show-ref", "--verify", "-q", `refs/heads/${name}`)) return name;
  }
  return undefined;
};

const compare = async ({
  isWorktree,
  ref,
  rightName,
  root,
  shortHead,
}: CompareOptions): Promise<GitAgainst | undefined> => {
  const MAX_COMMITS = 100;
  const found = await Exec.ask({ args: ["-C", root, "merge-base", ref, "HEAD"] });
  if (!found.isOk) return undefined;
  const mergeBase = found.stdout.trim();
  const range = `${mergeBase}..HEAD`;
  const [log, total, names, moved] = await Promise.all([
    Exec.read(root, "log", "-z", `--max-count=${MAX_COMMITS}`, "--format=%h%x1f%s%x1f%ct", range),
    Exec.read(root, "rev-list", "--count", range),
    Exec.read(root, "diff", "--name-status", "-z", "-M", mergeBase, "HEAD"),
    Exec.read(root, "rev-list", "--count", `${mergeBase}..${ref}`),
  ]);
  const since = short(mergeBase);
  const movedBy = Number(moved);
  return {
    commits: Parse.commits(log),
    files: Parse.nameStatus(names),
    heads: [isWorktree ? `${ref} · merge base ${since}` : `${ref} · ${since}`, `${rightName} · ${shortHead}`],
    label: `Against ${ref}`,
    mergeBase,
    scope: isWorktree
      ? `since ${since} on ${ref} · ${movedBy ? `${ref} moved ${movedBy}` : `${ref} has not moved`}`
      : `since ${since} on ${ref}`,
    total: Number(total),
  };
};

const mtimeOf = (path: string): number | undefined => {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return undefined;
  }
};

const countOf = async (dir: string, range: string): Promise<number> =>
  Number(await Exec.read(dir, "rev-list", "--count", range).catch(() => "0"));

const worktreeFacts = async ({
  against,
  base,
  hasPrePush,
  main,
  remote,
  root,
  status,
}: WorktreeFactsOptions): Promise<GitWorktreeFacts> => {
  const LOCKFILE = "pnpm-lock.yaml";
  const origin = `origin/${main}`;
  const hasOrigin = !!remote && (await Exec.holds(root, "rev-parse", "--verify", "-q", `refs/remotes/${origin}`));
  const [baseBranch, mainIsAncestor, originIsAncestor, originHasHead, mainLead, originLead] = await Promise.all([
    Exec.read(base, "branch", "--show-current").then((one) => one.trim()),
    Exec.holds(root, "merge-base", "--is-ancestor", main, "HEAD"),
    hasOrigin ? Exec.holds(root, "merge-base", "--is-ancestor", origin, "HEAD") : true,
    hasOrigin ? Exec.holds(root, "merge-base", "--is-ancestor", "HEAD", origin) : false,
    countOf(root, `HEAD..${main}`),
    hasOrigin ? countOf(root, `HEAD..${origin}`) : 0,
  ]);
  return {
    base,
    baseBranch,
    changesLockfile: !!against?.files.some((one) => one.path === LOCKFILE),
    commits: against?.total ?? 0,
    hasPrePush,
    isDetached: !status.branch,
    main,
    mainIsAncestor,
    mainLead,
    originHasHead,
    originIsAncestor,
    originLead,
    ref: status.branch ?? status.sha ?? "HEAD",
    remote,
    root,
    seat: "worktree",
    shortHead: short(status.sha ?? ""),
    uncommitted: status.work.length,
  };
};

const aheadOf = (status: GitStatus): Pick<GitRepo, "ahead" | "aheadTip"> => {
  if (!status.upstream || !status.branch) return {};
  const ahead = status.ahead ?? 0;
  const behind = status.behind ?? 0;
  return { ahead: `↑${ahead} ↓${behind}`, aheadTip: `${ahead} ahead of ${status.upstream}, ${behind} behind` };
};

const factsOf = ({
  base,
  root,
  status,
  subject,
}: {
  base?: string;
  root: string;
  status: GitStatus;
  subject: string;
}): GitFact[] => {
  const isDetached = !status.branch;
  const upstream: GitFact = status.upstream
    ? { k: "upstream", v: status.upstream }
    : { isMuted: true, k: "upstream", v: isDetached ? "none, a detached HEAD has none" : "none" };
  const seat: GitFact[] =
    base && base !== root
      ? [
          { k: "worktree", v: root.startsWith(`${base}/`) ? root.slice(base.length + 1) : tilde(root) },
          { k: "base", v: tilde(base) },
        ]
      : [{ k: "checkout", v: tilde(root) }];
  return [...(isDetached ? [{ k: "commit", v: subject }] : []), upstream, ...seat];
};

const lastOf = async (root: string, sha: string): Promise<GitLast> => {
  const [message, branches] = await Promise.all([
    Exec.read(root, "log", "-1", "--format=%s%x1f%b"),
    Exec.read(root, "branch", "-r", "--contains", short(sha)),
  ]);
  const [subject = "", body = ""] = message.split("\x1f");
  const remotes = branches
    .split("\n")
    .map((one) => one.trim())
    .filter((one) => one && !one.includes("->"));
  return { body: body.trim(), remotes, sha, short: short(sha), subject: subject.trim() };
};

const commitStepCommand = (root: string): string => printed({ args: ["-C", root, "commit", "-F", "-"] });

const commitPushOf = (root: string, facts: GitPlanFacts, work: GitWorkChange[]): GitCommitPush => {
  const next = Plan.of(Plan.afterACommit(facts));
  if (next.block) return next.block;
  const staged = work.filter((one) => one.box !== "off").length;
  const stays = work.filter((one) => one.box !== "on").length;
  const into =
    facts.seat === "worktree"
      ? `${facts.isDetached ? facts.shortHead : facts.ref} into ${facts.main}`
      : `${facts.main} to origin`;
  const files = `${staged} ${staged === 1 ? "file" : "files"}`;
  const intro = next.plan.panel.intro ?? "";
  return {
    armedLabel: next.plan.armedLabel ? "Commit and push? Press again" : undefined,
    kind: "open",
    panel: {
      intro: `Commits what is checked, ${intro.charAt(0).toLowerCase()}${intro.slice(1)}`,
      meta: `${files}, then ${commitsWord(facts.commits + 1)} · ${into}`,
      ...(stays
        ? {
            note: `${stays} ${stays === 1 ? "change stays" : "changes stay"} in the worktree, because only what is checked goes.`,
          }
        : {}),
      steps: [
        { command: commitStepCommand(root), label: "Commit", mark: "todo", sub: "runs the repo's hooks" },
        ...next.plan.panel.steps,
      ],
      title: "Commit and push",
    },
  };
};

const read = async (cwd: string): Promise<GitRead> => {
  if (!existsSync(cwd)) return { kind: "gone", path: cwd };
  const located = await Exec.ask({
    args: [
      "-C",
      cwd,
      "rev-parse",
      "--show-toplevel",
      "--git-path",
      "FETCH_HEAD",
      "--git-path",
      "hooks/pre-push",
      "--git-path",
      "hooks/pre-commit",
    ],
  });
  if (!located.isOk) return { kind: "none" };
  const [root = cwd, fetchHead = "", prePush = "", preCommit = ""] = located.stdout.trim().split("\n");
  const [rawStatus, rawWorktrees, remoteAnswer, rawIndex] = await Promise.all([
    Exec.read(root, "status", "--porcelain=v2", "--branch", "-z", "--untracked-files=all"),
    Exec.read(root, "worktree", "list", "--porcelain"),
    Exec.ask({ args: ["-C", root, "remote", "get-url", "origin"] }),
    Exec.read(root, "ls-files", "-s"),
  ]);
  const status = Parse.status(rawStatus);
  const remote = remoteAnswer.isOk ? remoteAnswer.stdout.trim() : undefined;
  const base = Parse.baseOf(rawWorktrees);
  const main = await mainOf(base ?? root);
  const subject = status.sha ? (await Exec.read(root, "log", "-1", "--format=%s")).trim() : "";
  const shortHead = short(status.sha ?? "");
  const rightName = status.branch ?? "HEAD";
  const hasPrePush = existsSync(resolve(cwd, prePush));

  const [last, recentLog] = status.sha
    ? await Promise.all([
        lastOf(root, status.sha),
        Exec.read(root, "log", "-z", "--max-count=5", "--format=%h%x1f%s%x1f%ct"),
      ])
    : [undefined, ""];

  const repo: GitRepo = {
    ...aheadOf(status),
    facts: factsOf({ base, root, status, subject }),
    fetchedAt: remote ? mtimeOf(resolve(cwd, fetchHead)) : undefined,
    hasPreCommit: existsSync(resolve(cwd, preCommit)),
    hasRemote: !!remote,
    isDetached: !status.branch,
    kind: "repo",
    label: status.branch ?? `Detached at ${shortHead}`,
    last,
    recent: Parse.commits(recentLog),
    rolled: Rolled.latestOf(root),
    root,
    sha: status.sha ?? "",
    shortHead,
    tree: createHash("sha1").update(rawIndex).digest("hex"),
    work: status.work,
  };
  if (!status.sha) return { kind: "repo", repo };

  if (base && base !== root && main) {
    const against = await compare({ isWorktree: true, ref: main, rightName, root, shortHead });
    const facts = await worktreeFacts({ against, base, hasPrePush, main, remote, root, status });
    const planned = Plan.of(facts);
    return {
      kind: "repo",
      planned,
      repo: { ...repo, against, commitPush: commitPushOf(root, facts, status.work), plan: planned.plan },
    };
  }

  const isOnMain = status.branch === main;
  const against = status.upstream
    ? await compare({ isWorktree: false, ref: status.upstream, rightName, root, shortHead })
    : undefined;
  if (isOnMain && remote && status.upstream && main) {
    const facts: GitPlanFacts = { base: root, commits: status.ahead ?? 0, hasPrePush, main, remote, seat: "main" };
    const planned = Plan.of(facts);
    return {
      kind: "repo",
      planned,
      repo: { ...repo, against, commitPush: commitPushOf(root, facts, status.work), plan: planned.plan },
    };
  }
  const foot = isOnMain
    ? undefined
    : "The button works from a worktree or from main. Pushing another branch comes with branch switching.";
  return { kind: "repo", repo: { ...repo, against, foot } };
};

export const Repo = { read };
