import { randomUUID } from "node:crypto";
import { createError } from "h3";
import type { GitLanding, GitStep } from "../../../shared/types/git.ts";
import { Exec, type GitAnswer } from "./exec.ts";
import { commitsWord, type GitMoveKind, type GitPlanned } from "./plan.ts";
import { Repo } from "./repo.ts";

export interface GitLandOptions {
  cwd: string;
  head: string;
  onChange: () => void;
}

interface StopOptions {
  facts: GitPlanned["facts"];
  said: string;
}

type Stop = Pick<GitLanding, "intro" | "meta" | "retryTip">;

const landings = new Map<string, GitLanding>();
const busy = new Set<string>();

// Git's hint: lines tell you to force or to pull, which this button never offers, so only they go.
const saidBy = ({ stderr, stdout }: GitAnswer): string =>
  [stdout, stderr]
    .join("\n")
    .split("\n")
    .filter((line) => line.trim() && !line.startsWith("hint:"))
    .join("\n");

const shaOf = async (dir: string, ref: string): Promise<string> =>
  (await Exec.read(dir, "rev-parse", "--short=7", ref)).trim();

const whyBaseRefused = (said: string): string => {
  if (/untracked working tree files/.test(said)) return "an untracked file there is in the way";
  if (/local changes/.test(said)) return "uncommitted changes there are in the way";
  if (/Not possible to fast-forward/.test(said)) return "it has commits origin does not";
  return "git refused the fast-forward";
};

const movedBy = (count: number): string => (count ? `moved ${commitsWord(count)}` : "moved");

const STOPS: Record<GitMoveKind, (options: StopOptions) => Promise<Stop>> = {
  check: async () => ({ meta: "nothing changed" }),
  install: async () => ({
    intro: "The commits are in the base checkout and its install failed, so its dependencies are out of date.",
    meta: "landed, not installed",
  }),
  land: async ({ facts, said }) => {
    if (facts.seat === "main") return { meta: "nothing changed" };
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

const setStep = (landing: GitLanding, index: number, change: Partial<GitStep>): void => {
  landing.steps = landing.steps.map((step, at) => (at === index ? { ...step, ...change } : step));
};

const finished = (planned: GitPlanned, sha: string): Pick<GitLanding, "meta" | "title"> => {
  const { facts } = planned;
  if (facts.seat === "main") return { meta: `${facts.main} at ${sha} on origin`, title: "Pushed to the real repo" };
  if (!facts.remote)
    return { meta: `${facts.main} at ${sha} · this base has no remote`, title: "Landed in the real repo" };
  return { meta: `${facts.main} at ${sha} on origin and in the base`, title: "Pushed to the real repo" };
};

const drive = async (landing: GitLanding, planned: GitPlanned, onChange: () => void): Promise<void> => {
  for (const [index, move] of planned.moves.entries()) {
    if (!move.call) continue;
    setStep(landing, index, { answer: move.running, isLive: true, mark: "run" });
    onChange();
    const answer = await Exec.ask(move.call);
    const said = saidBy(answer);
    if (answer.isOk) {
      setStep(landing, index, { answer: said, isLive: false, mark: "done" });
      continue;
    }
    const stop = await STOPS[move.kind]({ facts: planned.facts, said });
    setStep(landing, index, { answer: undefined, isLive: false, mark: "bad", refusal: said });
    landing.steps = landing.steps.map((step, at) => (at > index ? { ...step, mark: "skip" } : step));
    patch(landing, { ...stop, at: Date.now(), isBad: true, phase: "stopped", title: `Stopped at step ${index + 1}` });
    return;
  }
  const sha = await shaOf(planned.facts.base, planned.facts.main);
  patch(landing, { ...finished(planned, sha), at: Date.now(), phase: "done" });
};

const refuse = (statusMessage: string): Error => createError({ statusCode: 409, statusMessage });

const land = async ({ cwd, head, onChange }: GitLandOptions): Promise<GitLanding> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo" || !read.planned || read.planned.plan.isOff) throw refuse("There is nothing to land here.");
  const { planned, repo } = read;
  if (repo.sha !== head) throw refuse("The branch moved since this was shown, so nothing ran. Look again, then press.");
  const lock = planned.facts.base;
  if (busy.has(lock)) throw refuse("A landing is already running on this checkout.");

  const { intro, meta, steps } = planned.plan.panel;
  const landing: GitLanding = {
    at: Date.now(),
    id: randomUUID(),
    intro,
    meta,
    phase: "running",
    steps,
    title: "Pushing to the real repo",
  };
  landings.set(repo.root, landing);

  if (planned.isBlocked) {
    patch(landing, { ...planned.plan.panel, phase: "stopped", retryTip: "Checks the base again" });
    onChange();
    return landing;
  }

  busy.add(lock);
  void drive(landing, planned, onChange)
    .catch((error: unknown) => {
      console.error("[git] a landing crashed", error);
      patch(landing, { isBad: true, meta: "stopped by an error", phase: "stopped", title: "Stopped" });
    })
    .finally(() => {
      busy.delete(lock);
      onChange();
    });
  return landing;
};

const landingOf = (root: string): GitLanding | undefined => landings.get(root);

const close = (root: string): void => void landings.delete(root);

export const Landing = { close, land, landingOf };
