import type { GitStep } from "../../../../shared/types/git/plan.ts";
import { Steps, type StepCall } from "../step.ts";
import type { GitPlanFacts, GitWorktreeFacts } from "./facts.ts";

export type GitMoveKind = "check" | "push" | "land" | "install";

export interface GitMove {
  kind: GitMoveKind;
  step: GitStep;
  call?: StepCall;
  running?: string;
}

interface MoveOptions {
  kind: GitMoveKind;
  label: string;
  sub: string;
  call: StepCall;
  running?: string;
}

interface PushOptions {
  label: string;
  sub?: string;
  args: string[];
}

const LONG_MS = 5 * 60 * 1000;

const move = ({ kind, label, sub, call, running = "Running" }: MoveOptions): GitMove => ({
  call,
  kind,
  running,
  step: { command: Steps.printed(call), label, mark: "todo", sub },
});

const push = (facts: GitPlanFacts, { label, sub = "a shared remote", args }: PushOptions): GitMove => {
  const dir = facts.seat === "worktree" ? facts.root : facts.base;
  return move({
    kind: "push",
    label,
    sub,
    call: { args: ["-C", dir, "push", ...args], timeoutMs: LONG_MS },
    running: facts.hasPrePush ? "Running the repo's pre-push hook" : "Pushing",
  });
};

const toOrigin = (facts: GitWorktreeFacts): GitMove =>
  push(facts, { label: `Push to ${facts.main} on origin`, args: ["origin", `${facts.ref}:${facts.main}`] });

const fastForward = ({ base, main, ref, remote }: GitWorktreeFacts): GitMove =>
  move({
    kind: "land",
    label: `Fast-forward ${main}`,
    sub: "in the base checkout",
    call: { args: ["-C", base, "merge", "--ff-only", remote ? `origin/${main}` : ref] },
  });

const install = ({ base }: GitWorktreeFacts): GitMove =>
  move({
    kind: "install",
    label: "Install dependencies",
    sub: "pnpm-lock.yaml changes in these commits",
    call: { args: ["-C", base, "install", "--frozen-lockfile"], bin: "pnpm", timeoutMs: LONG_MS },
  });

const toBase = (facts: GitWorktreeFacts): GitMove[] => [
  fastForward(facts),
  ...(facts.changesLockfile ? [install(facts)] : []),
];

// The one place that orders a landing. Push first, because a refusal there leaves the base untouched.
const landing = (facts: GitWorktreeFacts): GitMove[] => [...(facts.remote ? [toOrigin(facts)] : []), ...toBase(facts)];

const skipped = (one: GitMove): GitMove => ({ ...one, call: undefined, step: { ...one.step, mark: "skip" } });

/** The steps that take commits to origin and into the base checkout. */
export const Moves = { landing, push, skipped, toBase, toOrigin };
