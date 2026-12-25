import { homedir } from "node:os";
import type { GitPlan, GitPushBlock, GitStep } from "../../../../shared/types/git.ts";
import type { StepCall } from "../step.ts";

export type GitMoveKind = "check" | "push" | "land" | "install";

export interface GitMove {
  kind: GitMoveKind;
  step: GitStep;
  call?: StepCall;
  running?: string;
}

export interface GitWorktreeFacts {
  seat: "worktree";
  root: string;
  base: string;
  main: string;
  ref: string;
  shortHead: string;
  isDetached: boolean;
  commits: number;
  uncommitted: number;
  remote?: string;
  baseBranch: string;
  mainIsAncestor: boolean;
  mainLead: number;
  originIsAncestor: boolean;
  originHasHead: boolean;
  originLead: number;
  changesLockfile: boolean;
  hasPrePush: boolean;
}

export interface GitMainFacts {
  seat: "main";
  base: string;
  main: string;
  commits: number;
  remote: string;
  hasPrePush: boolean;
}

export interface GitBranchFacts {
  seat: "branch";
  base: string;
  main: string;
  commits: number;
  remote: string;
  upstream?: string;
  hasPrePush: boolean;
}

export type GitPlanFacts = GitWorktreeFacts | GitMainFacts | GitBranchFacts;

export interface GitPlanned {
  plan: GitPlan;
  moves: GitMove[];
  facts: GitPlanFacts;
  block?: GitPushBlock;
}

interface BlockOptions {
  label: string;
  sub: string;
  args: string[];
  refusal: string;
  intro: string;
  buttonLabel: string;
  why: string;
}

const PUSH_LABEL = "Push to the real repo";
const LONG_MS = 5 * 60 * 1000;

export const tilde = (path: string): string => (path.startsWith(homedir()) ? `~${path.slice(homedir().length)}` : path);

export const printed = ({ args, bin }: StepCall): string =>
  [bin ?? "git", args[0], tilde(args[1] ?? ""), ...args.slice(2)].join(" ");

export const commitsWord = (count: number): string => `${count} ${count === 1 ? "commit" : "commits"}`;

export interface PlanMoveOptions {
  kind: GitMoveKind;
  label: string;
  sub: string;
  call: StepCall;
  running?: string;
}

const move = ({ kind, label, sub, call, running = "Running" }: PlanMoveOptions): GitMove => ({
  call,
  kind,
  running,
  step: { command: printed(call), label, mark: "todo", sub },
});

const hookNote = (facts: GitPlanFacts): string => (facts.hasPrePush ? "Running the repo's pre-push hook" : "Pushing");

const pushBranch = (facts: GitWorktreeFacts): GitMove =>
  move({
    kind: "push",
    label: `Push to ${facts.main} on origin`,
    sub: "a shared remote",
    call: { args: ["-C", facts.root, "push", "origin", `${facts.ref}:${facts.main}`], timeoutMs: LONG_MS },
    running: hookNote(facts),
  });

const fastForward = (facts: GitWorktreeFacts, from: string): GitMove =>
  move({
    kind: "land",
    label: `Fast-forward ${facts.main}`,
    sub: "in the base checkout",
    call: {
      args: ["-C", facts.base, "merge", "--ff-only", from],
    },
  });

const install = (facts: GitWorktreeFacts): GitMove =>
  move({
    kind: "install",
    label: "Install dependencies",
    sub: "pnpm-lock.yaml changes in these commits",
    call: {
      args: ["-C", facts.base, "install", "--frozen-lockfile"],
      bin: "pnpm",
      timeoutMs: LONG_MS,
    },
  });

const baseMoves = (facts: GitWorktreeFacts): GitMove[] => [
  fastForward(facts, facts.remote ? `origin/${facts.main}` : facts.ref),
  ...(facts.changesLockfile ? [install(facts)] : []),
];

// The one place that orders a landing. Push first, because a refusal there leaves the base untouched.
const movesOf = (facts: GitWorktreeFacts): GitMove[] => [
  ...(facts.remote ? [pushBranch(facts)] : []),
  ...baseMoves(facts),
];

const skipped = (one: GitMove): GitMove => ({ ...one, call: undefined, step: { ...one.step, mark: "skip" } });

const stayNote = (uncommitted: number): string | undefined => {
  if (!uncommitted) return undefined;
  const word = uncommitted === 1 ? "uncommitted change stays" : "uncommitted changes stay";
  return `${uncommitted} ${word} in the worktree, because only commits land.`;
};

const tipOf = (facts: GitWorktreeFacts): string =>
  `Pushes ${commitsWord(facts.commits)}${facts.isDetached ? " by their hash" : ""}, then lands them`;

const blocked = (
  facts: GitWorktreeFacts,
  { args, buttonLabel, intro, label, refusal, sub, why }: BlockOptions,
): GitPlanned => {
  const check: GitMove = { kind: "check", step: { command: printed({ args }), label, mark: "bad", refusal, sub } };
  const moves = [check, ...movesOf(facts).map(skipped)];
  const stopped = { isBad: true, meta: "nothing changed", steps: moves.map((one) => one.step) };
  return {
    block: {
      kind: "blocked",
      label: buttonLabel,
      panel: {
        ...stopped,
        intro: `${why}. Commit alone keeps it on ${facts.isDetached ? "a detached HEAD" : facts.ref}.`,
        title: "Can't push from here",
      },
      why,
    },
    facts,
    moves,
    plan: {
      label: PUSH_LABEL,
      panel: { ...stopped, intro, title: "Stopped at step 1" },
      tip: tipOf(facts),
    },
  };
};

const introOf = (facts: GitWorktreeFacts): string => {
  const { changesLockfile, commits, main, remote } = facts;
  const base = tilde(facts.base);
  const installs = changesLockfile ? ", then installs what they change" : "";
  if (!remote) return `Fast-forwards ${main} in ${base}${installs}.`;
  const pushes = `Pushes ${commitsWord(commits)} to ${main} on origin at ${remote}`;
  return changesLockfile
    ? `${pushes}, fast-forwards ${main} in ${base}${installs}.`
    : `${pushes}, then fast-forwards ${main} in ${base}.`;
};

const nothingLeft = (facts: GitPlanFacts): GitPlanned => ({
  facts,
  moves: [],
  plan: {
    isOff: true,
    label: facts.remote ? "Nothing to push" : "Nothing to land",
    panel: { meta: "", steps: [], title: "" },
    tip: "",
  },
});

const landing = (facts: GitWorktreeFacts): GitPlanned => {
  const what = commitsWord(facts.commits);
  const planned = (plan: Omit<GitPlan, "panel">, moves: GitMove[] = movesOf(facts)): GitPlanned => ({
    facts,
    moves,
    plan: {
      ...plan,
      panel: {
        intro: introOf(facts),
        meta: `${what} · ${facts.isDetached ? facts.shortHead : facts.ref} into ${facts.main}`,
        note: stayNote(facts.uncommitted),
        steps: moves.map((one) => one.step),
        title: PUSH_LABEL,
      },
    },
  });
  if (!facts.remote) return planned({ label: PUSH_LABEL, tip: `Lands ${what}` });
  if (facts.originHasHead) {
    const pushed = skipped(pushBranch(facts));
    const alreadyThere = { ...pushed, step: { ...pushed.step, answer: `origin already has ${facts.shortHead}` } };
    return planned({ label: "Fast-forward the base", tip: "Runs step 2 again" }, [alreadyThere, ...baseMoves(facts)]);
  }
  const gitWillRefuse = !facts.originIsAncestor;
  return planned({
    label: PUSH_LABEL,
    tip: tipOf(facts),
    ...(gitWillRefuse ? {} : { armedLabel: `Push ${what}? Press again` }),
  });
};

const fromWorktree = (facts: GitWorktreeFacts): GitPlanned => {
  if (!facts.commits) return nothingLeft(facts);
  if (facts.baseBranch !== facts.main) {
    const on = facts.baseBranch || "a detached HEAD";
    return blocked(facts, {
      args: ["-C", facts.base, "branch", "--show-current"],
      buttonLabel: `Can't push, base off ${facts.main}`,
      intro: `The base checkout is on ${on}, so nothing ran. The button only lands on ${facts.main}.`,
      label: "Check the base",
      refusal: facts.baseBranch || "(detached)",
      sub: `it has to be on ${facts.main}`,
      why: `The base checkout is on ${on}, so the push will not go`,
    });
  }
  const pushWouldStrandBase = !!facts.remote && facts.originIsAncestor && !facts.originHasHead && !facts.mainIsAncestor;
  if (pushWouldStrandBase) {
    return blocked(facts, {
      args: ["-C", facts.root, "merge-base", "--is-ancestor", facts.main, facts.ref],
      buttonLabel: "Can't push, base ahead of origin",
      intro: `${facts.main} in the base checkout has commits origin does not, so a push would leave the base unable to fast-forward. Nothing ran.`,
      label: "Check the base",
      refusal: `${facts.main} in the base has ${commitsWord(facts.mainLead)} that ${facts.isDetached ? facts.shortHead : facts.ref} does not`,
      sub: `${facts.main} has to be under this branch`,
      why: `${facts.main} in the base checkout has commits origin does not, so a push would leave the base unable to fast-forward`,
    });
  }
  return landing(facts);
};

const fromMain = (facts: GitMainFacts): GitPlanned => {
  if (!facts.commits) return nothingLeft(facts);
  const what = commitsWord(facts.commits);
  const push = move({
    kind: "push",
    label: `Push to ${facts.main} on origin`,
    sub: "a shared remote",
    call: { args: ["-C", facts.base, "push", "origin", facts.main], timeoutMs: LONG_MS },
    running: hookNote(facts),
  });
  return {
    facts,
    moves: [push],
    plan: {
      armedLabel: `Push ${what}? Press again`,
      label: "Push to origin",
      panel: {
        intro: `Pushes ${what} on ${facts.main} to origin at ${facts.remote}.`,
        meta: `${what} · ${facts.main} to origin`,
        steps: [push.step],
        title: PUSH_LABEL,
      },
      tip: `Pushes ${facts.main} to origin`,
    },
  };
};

const fromBranch = (facts: GitBranchFacts): GitPlanned => {
  if (!facts.commits) return nothingLeft(facts);
  const { base, commits, hasPrePush, main: branch, remote, upstream } = facts;
  const what = commitsWord(commits);
  const push = move({
    kind: "push",
    label: upstream ? "Push" : "Push and track",
    sub: upstream ? "a shared remote" : "a new branch on origin",
    call: { args: ["-C", base, "push", ...(upstream ? [] : ["-u"]), "origin", branch], timeoutMs: LONG_MS },
    running: hasPrePush ? "Running the repo's pre-push hook" : "Pushing",
  });
  const name = upstream ? `Push ${branch} to origin` : `Publish ${branch}`;
  return {
    facts,
    moves: [push],
    plan: {
      armedLabel: upstream ? `Push ${what}? Press again` : `Publish ${branch}? Press again`,
      label: upstream ? "Push to its upstream" : "Publish",
      panel: {
        intro: upstream
          ? `Pushes ${what} on ${branch} to origin at ${remote}. It never forces.`
          : `Pushes ${what} to a new branch on origin at ${remote} and makes it this branch's upstream. It never forces.`,
        meta: upstream ? `${what} · ${branch} to ${upstream}` : `${what} · no upstream yet`,
        steps: [push.step],
        title: name,
      },
      tip: upstream ? `Pushes ${what} to ${upstream}` : `Pushes ${what} to a new branch on origin`,
    },
  };
};

const PLANS: { [K in GitPlanFacts["seat"]]: (facts: Extract<GitPlanFacts, { seat: K }>) => GitPlanned } = {
  branch: fromBranch,
  main: fromMain,
  worktree: fromWorktree,
};

const of = (facts: GitPlanFacts): GitPlanned => {
  if (facts.seat === "worktree") return PLANS.worktree(facts);
  return facts.seat === "main" ? PLANS.main(facts) : PLANS.branch(facts);
};

const afterACommit = (facts: GitPlanFacts): GitPlanFacts =>
  facts.seat === "worktree"
    ? { ...facts, commits: facts.commits + 1, originHasHead: false }
    : { ...facts, commits: facts.commits + 1 };

export const Plan = { afterACommit, of };
