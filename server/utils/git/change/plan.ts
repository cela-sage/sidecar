import { lowerFirst } from "es-toolkit";
import { homePath } from "../../../../lib/file.ts";
import type { GitWorkChange } from "../../../../shared/types/git/change.ts";
import type { GitCommitPush, GitPlan, GitPushBlock } from "../../../../shared/types/git/plan.ts";
import { plural } from "../../../../shared/utils/text.ts";
import { Steps } from "../step.ts";
import type { GitBranchFacts, GitMainFacts, GitPlanFacts, GitWorktreeFacts } from "./facts.ts";
import { Moves, type GitMove } from "./moves.ts";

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

interface CommitPushOptions {
  root: string;
  facts: GitPlanFacts;
  work: GitWorkChange[];
}

const PUSH_LABEL = "Push to the real repo";

const headOf = ({ isDetached, shortHead, ref }: GitWorktreeFacts): string => (isDetached ? shortHead : ref);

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

const landTip = ({ commits, isDetached }: GitWorktreeFacts): string =>
  `Pushes ${plural(commits, "commit")}${isDetached ? " by their hash" : ""}, then lands them`;

const blocked = (facts: GitWorktreeFacts, { args, buttonLabel, intro, why, ...check }: BlockOptions): GitPlanned => {
  const { isDetached, ref } = facts;
  const moves: GitMove[] = [
    { kind: "check", step: { command: Steps.printed({ args }), mark: "bad", ...check } },
    ...Moves.landing(facts).map(Moves.skipped),
  ];
  const stopped = { isBad: true, meta: "nothing changed", steps: moves.map((one) => one.step) };
  const alone = `${why}. Commit alone keeps it on ${isDetached ? "a detached HEAD" : ref}.`;
  return {
    block: {
      kind: "blocked",
      label: buttonLabel,
      panel: { ...stopped, intro: alone, title: "Can't push from here" },
      why,
    },
    facts,
    moves,
    plan: { label: PUSH_LABEL, panel: { ...stopped, intro, title: "Stopped at step 1" }, tip: landTip(facts) },
  };
};

const landIntro = ({ base, changesLockfile, commits, main, remote }: GitWorktreeFacts): string => {
  const lands = `fast-forwards ${main} in ${homePath(base)}`;
  const installs = changesLockfile ? ", then installs what they change" : "";
  if (!remote) return `F${lands.slice(1)}${installs}.`;
  const pushes = `Pushes ${plural(commits, "commit")} to ${main} on origin at ${remote}`;
  return `${pushes}, ${changesLockfile ? "" : "then "}${lands}${installs}.`;
};

const stayNote = (uncommitted: number): string | undefined =>
  uncommitted
    ? `${uncommitted} uncommitted ${uncommitted === 1 ? "change stays" : "changes stay"} in the worktree, because only commits land.`
    : undefined;

const landing = (facts: GitWorktreeFacts): GitPlanned => {
  const what = plural(facts.commits, "commit");
  const planned = (plan: Omit<GitPlan, "panel">, moves = Moves.landing(facts)): GitPlanned => ({
    facts,
    moves,
    plan: {
      ...plan,
      panel: {
        intro: landIntro(facts),
        meta: `${what} · ${headOf(facts)} into ${facts.main}`,
        note: stayNote(facts.uncommitted),
        steps: moves.map((one) => one.step),
        title: PUSH_LABEL,
      },
    },
  });
  if (!facts.remote) return planned({ label: PUSH_LABEL, tip: `Lands ${what}` });
  if (facts.originHasHead) {
    const pushed = Moves.skipped(Moves.toOrigin(facts));
    const there: GitMove = { ...pushed, step: { ...pushed.step, answer: `origin already has ${facts.shortHead}` } };
    return planned({ label: "Fast-forward the base", tip: "Runs step 2 again" }, [there, ...Moves.toBase(facts)]);
  }
  return planned({
    label: PUSH_LABEL,
    tip: landTip(facts),
    ...(facts.originIsAncestor ? { armedLabel: `Push ${what}? Press again` } : {}),
  });
};

const fromWorktree = (facts: GitWorktreeFacts): GitPlanned => {
  const { base, baseBranch, main, mainLead, ref, root } = facts;
  if (baseBranch !== main) {
    const on = baseBranch || "a detached HEAD";
    return blocked(facts, {
      args: ["-C", base, "branch", "--show-current"],
      buttonLabel: `Can't push, base off ${main}`,
      intro: `The base checkout is on ${on}, so nothing ran. The button only lands on ${main}.`,
      label: "Check the base",
      refusal: baseBranch || "(detached)",
      sub: `it has to be on ${main}`,
      why: `The base checkout is on ${on}, so the push will not go`,
    });
  }
  const wouldStrandBase = !!facts.remote && facts.originIsAncestor && !facts.originHasHead && !facts.mainIsAncestor;
  if (!wouldStrandBase) return landing(facts);
  const why = `${main} in the base checkout has commits origin does not, so a push would leave the base unable to fast-forward`;
  return blocked(facts, {
    args: ["-C", root, "merge-base", "--is-ancestor", main, ref],
    buttonLabel: "Can't push, base ahead of origin",
    intro: `${why}. Nothing ran.`,
    label: "Check the base",
    refusal: `${main} in the base has ${plural(mainLead, "commit")} that ${headOf(facts)} does not`,
    sub: `${main} has to be under this branch`,
    why,
  });
};

const fromMain = (facts: GitMainFacts): GitPlanned => {
  const { commits, main, remote } = facts;
  const what = plural(commits, "commit");
  const push = Moves.push(facts, { label: `Push to ${main} on origin`, args: ["origin", main] });
  return {
    facts,
    moves: [push],
    plan: {
      armedLabel: `Push ${what}? Press again`,
      label: "Push to origin",
      panel: {
        intro: `Pushes ${what} on ${main} to origin at ${remote}.`,
        meta: `${what} · ${main} to origin`,
        steps: [push.step],
        title: PUSH_LABEL,
      },
      tip: `Pushes ${main} to origin`,
    },
  };
};

const fromBranch = (facts: GitBranchFacts): GitPlanned => {
  const { commits, main: branch, remote, upstream } = facts;
  const what = plural(commits, "commit");
  if (upstream) {
    const push = Moves.push(facts, { label: "Push", args: ["origin", branch] });
    return {
      facts,
      moves: [push],
      plan: {
        armedLabel: `Push ${what}? Press again`,
        label: "Push to its upstream",
        panel: {
          intro: `Pushes ${what} on ${branch} to origin at ${remote}. It never forces.`,
          meta: `${what} · ${branch} to ${upstream}`,
          steps: [push.step],
          title: `Push ${branch} to origin`,
        },
        tip: `Pushes ${what} to ${upstream}`,
      },
    };
  }
  const publish = { label: "Push and track", sub: "a new branch on origin", args: ["-u", "origin", branch] };
  const push = Moves.push(facts, publish);
  return {
    facts,
    moves: [push],
    plan: {
      armedLabel: `Publish ${branch}? Press again`,
      label: "Publish",
      panel: {
        intro: `Pushes ${what} to a new branch on origin at ${remote} and makes it this branch's upstream. It never forces.`,
        meta: `${what} · no upstream yet`,
        steps: [push.step],
        title: `Publish ${branch}`,
      },
      tip: `Pushes ${what} to a new branch on origin`,
    },
  };
};

const of = (facts: GitPlanFacts): GitPlanned => {
  if (!facts.commits) return nothingLeft(facts);
  if (facts.seat === "worktree") return fromWorktree(facts);
  return facts.seat === "main" ? fromMain(facts) : fromBranch(facts);
};

const oneMore = (facts: GitPlanFacts): GitPlanFacts => {
  const commits = facts.commits + 1;
  return facts.seat === "worktree" ? { ...facts, commits, originHasHead: false } : { ...facts, commits };
};

const withCommit = ({ root, facts, work }: CommitPushOptions): GitCommitPush => {
  const { block, plan } = of(oneMore(facts));
  if (block) return block;
  const staged = work.filter((one) => one.box !== "off").length;
  const stays = work.filter((one) => one.box !== "on").length;
  const into = facts.seat === "worktree" ? `${headOf(facts)} into ${facts.main}` : `${facts.main} to origin`;
  const stay = `${stays} ${stays === 1 ? "change stays" : "changes stay"} in the worktree, because only what is checked goes.`;
  const command = Steps.printed({ args: ["-C", root, "commit", "-F", "-"] });
  return {
    armedLabel: plan.armedLabel ? "Commit and push? Press again" : undefined,
    kind: "open",
    panel: {
      intro: `Commits what is checked, ${lowerFirst(plan.panel.intro ?? "")}`,
      meta: `${plural(staged, "file")}, then ${plural(facts.commits + 1, "commit")} · ${into}`,
      ...(stays ? { note: stay } : {}),
      steps: [{ command, label: "Commit", mark: "todo", sub: "runs the repo's hooks" }, ...plan.panel.steps],
      title: "Commit and push",
    },
  };
};

/** What the push button says and does from where the checkout stands, alone or after a commit. */
export const Plan = { of, withCommit };
