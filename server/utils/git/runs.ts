import { randomUUID } from "node:crypto";
import { createError } from "h3";
import type { GitLanding, GitStep } from "../../../shared/types/git/plan.ts";
import type { GitMoveKind } from "./change/moves.ts";
import type { GitPlanned } from "./change/plan.ts";
import { Steps, type StepCall } from "./step.ts";
import type { CommandAnswer } from "../../../lib/command.ts";
import { Git } from "../../../lib/git.ts";
import { plural } from "../../../shared/utils/text.ts";

export interface GitStopOptions {
  facts: GitPlanned["facts"];
  said: string;
}

export type GitStop = Pick<GitLanding, "intro" | "meta" | "retryTip">;

export interface GitRunStep {
  call: StepCall;
  label: string;
  sub: string;
}

export interface GitRunOptions {
  root: string;
  lock?: string;
  title: string;
  meta: string;
  steps: GitRunStep[];
  onChange: () => void;
  finish: () => Promise<Pick<GitLanding, "meta" | "title"> & { note?: string }>;
  refused: (said: string, index: number) => Pick<GitLanding, "intro" | "meta" | "title">;
}

export interface GitDriveOptions {
  landing: GitLanding;
  planned: GitPlanned;
  onChange: () => void;
  at?: number;
  stopAs?: (stop: GitStop) => GitStop;
}

const landings = new Map<string, GitLanding>();
const busy = new Set<string>();

// Git's hint: lines tell you to force or to pull, which this button never offers, so only they go.
const saidBy = ({ stderr, stdout }: CommandAnswer): string =>
  [stdout, stderr]
    .join("\n")
    .split("\n")
    .filter((line) => line.trim() && !line.startsWith("hint:"))
    .join("\n");

const shaOf = async (dir: string, ref: string): Promise<string> =>
  (await Git.read(dir, "rev-parse", "--short=7", ref)).trim();

const whyBaseRefused = (said: string): string => {
  if (/untracked working tree files/.test(said)) return "an untracked file there is in the way";
  if (/local changes/.test(said)) return "uncommitted changes there are in the way";
  if (/Not possible to fast-forward/.test(said)) return "it has commits origin does not";
  return "git refused the fast-forward";
};

const movedBy = (count: number): string => (count ? `moved ${plural(count, "commit")}` : "moved");

const STOPS: Record<GitMoveKind, (options: GitStopOptions) => Promise<GitStop>> = {
  check: async () => ({ meta: "nothing changed" }),
  install: async () => ({
    intro: "The commits are in the base checkout and its install failed, so its dependencies are out of date.",
    meta: "landed, not installed",
  }),
  land: async ({ facts, said }) => {
    if (facts.seat !== "worktree") return { meta: "nothing changed" };
    if (!facts.remote) {
      return {
        intro: `${facts.main} ${movedBy(facts.mainLead)} since ${facts.ref} was cut, so ${facts.ref} can't fast-forward onto it.`,
        meta: "nothing changed",
        retryTip: `Checks the branch against ${facts.main} again`,
      };
    }
    const at = await shaOf(facts.base, facts.main);
    return {
      intro: `origin has ${facts.shortHead}, and the base checkout is still at ${at} because ${whyBaseRefused(said)}.`,
      meta: "on origin, not in the base",
      retryTip: "Runs step 2 again",
    };
  },
  push: async ({ facts, said }) => {
    if (/non-fast-forward|fetch first/.test(said)) {
      const ref = facts.seat === "worktree" ? facts.ref : facts.main;
      const lead = facts.seat === "worktree" ? facts.originLead : 0;
      return {
        intro: `${facts.main} on origin ${movedBy(lead)} since ${ref} was cut, so ${ref} can't fast-forward onto it.`,
        meta: "nothing changed",
        retryTip: `Checks the branch against ${facts.main} again`,
      };
    }
    return {
      intro: /^fatal:/m.test(said)
        ? "The push failed, so nothing went to origin and the base did not move."
        : "The repo's pre-push hook refused, so nothing went to origin and the base did not move.",
      meta: "nothing changed",
      retryTip: "Confirms, then runs again",
    };
  },
};

const patch = (landing: GitLanding, change: Partial<GitLanding>): void => void Object.assign(landing, change);

export interface RunsSetStepOptions {
  landing: GitLanding;
  index: number;
  change: Partial<GitStep>;
}

const setStep = ({ landing, index, change }: RunsSetStepOptions): void => {
  landing.steps = landing.steps.map((step, at) => (at === index ? { ...step, ...change } : step));
};

const finished = (planned: GitPlanned, sha: string): Pick<GitLanding, "meta" | "title"> => {
  const { facts } = planned;
  if (facts.seat === "branch") return { meta: `${facts.main} at ${sha} on origin`, title: `Pushed ${facts.main}` };
  if (facts.seat === "main") return { meta: `${facts.main} at ${sha} on origin`, title: "Pushed to the real repo" };
  if (!facts.remote)
    return { meta: `${facts.main} at ${sha} · this base has no remote`, title: "Landed in the real repo" };
  return { meta: `${facts.main} at ${sha} on origin and in the base`, title: "Pushed to the real repo" };
};

const drive = async ({ at = 0, landing, onChange, planned, stopAs = (one) => one }: GitDriveOptions): Promise<void> => {
  for (const [offset, move] of planned.moves.entries()) {
    if (!move.call) continue;
    const index = at + offset;
    setStep({ landing, index, change: { answer: move.running, isLive: true, mark: "run" } });
    onChange();
    const answer = await Steps.run(move.call);
    const said = saidBy(answer);
    if (answer.isOk) {
      setStep({ landing, index, change: { answer: said, isLive: false, mark: "done" } });
      continue;
    }
    const stop = stopAs(await STOPS[move.kind]({ facts: planned.facts, said }));
    setStep({ landing, index, change: { answer: undefined, isLive: false, mark: "bad", refusal: said } });
    landing.steps = landing.steps.map((step, stepAt) => (stepAt > index ? { ...step, mark: "skip" } : step));
    patch(landing, { ...stop, at: Date.now(), isBad: true, phase: "stopped", title: `Stopped at step ${index + 1}` });
    return;
  }
  const sha = await shaOf(planned.facts.base, planned.facts.main);
  const done = finished(planned, sha);
  patch(landing, { ...done, at: Date.now(), phase: "done", title: at ? "Committed and pushed" : done.title });
};

const refuse = (statusMessage: string): Error => createError({ statusCode: 409, statusMessage });

const begin = (root: string, start: Pick<GitLanding, "intro" | "meta" | "steps" | "title">): GitLanding => {
  const landing: GitLanding = { at: Date.now(), id: randomUUID(), phase: "running", ...start };
  landings.set(root, landing);
  return landing;
};

const stop = (root: string, start: Pick<GitLanding, "intro" | "steps" | "title"> & { meta?: string }): GitLanding => {
  const landing = begin(root, { meta: "nothing changed", ...start });
  patch(landing, { isBad: true, phase: "stopped" });
  return landing;
};

export interface RunsHoldOptions {
  lock: string;
  work: () => Promise<void>;
  landing: GitLanding;
  onChange: () => void;
}

const hold = ({ lock, work, landing, onChange }: RunsHoldOptions): void => {
  if (busy.has(lock)) throw refuse("A landing is already running on this checkout.");
  busy.add(lock);
  void work()
    .catch((error: unknown) => {
      console.error("[git] a run crashed", error);
      patch(landing, { isBad: true, meta: "stopped by an error", phase: "stopped", title: "Stopped" });
    })
    .finally(() => {
      busy.delete(lock);
      onChange();
    });
};

const run = ({ finish, lock, meta, onChange, refused, root, steps, title }: GitRunOptions): GitLanding => {
  const landing = begin(root, {
    meta,
    steps: steps.map(({ call, label, sub }) => ({ command: Steps.printed(call), label, mark: "todo", sub })),
    title,
  });
  const work = async (): Promise<void> => {
    for (const [index, { call }] of steps.entries()) {
      setStep({ landing, index, change: { answer: "Running", isLive: true, mark: "run" } });
      onChange();
      const answer = await Steps.run(call);
      const said = saidBy(answer);
      if (!answer.isOk) {
        setStep({ landing, index, change: { answer: undefined, isLive: false, mark: "bad", refusal: said } });
        landing.steps = landing.steps.map((step, at) => (at > index ? { ...step, mark: "skip" } : step));
        patch(landing, { ...refused(said, index), at: Date.now(), isBad: true, phase: "stopped" });
        return;
      }
      setStep({ landing, index, change: { answer: said, isLive: false, mark: "done" } });
    }
    patch(landing, { ...(await finish()), at: Date.now(), phase: "done" });
  };
  hold({ lock: lock ?? root, work, landing, onChange });
  return landing;
};

const landingOf = (root: string): GitLanding | undefined => landings.get(root);

const close = (root: string): void => void landings.delete(root);

export const Runs = { begin, close, drive, hold, landingOf, patch, refuse, run, saidBy, setStep, shaOf, stop };
