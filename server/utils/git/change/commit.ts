import type { GitLanding } from "../../../../shared/types/git/plan.ts";
import type { GitRepo } from "../../../../shared/types/git/repo.ts";
import { Lines } from "../../../../shared/utils/lines.ts";
import { plural } from "../../../../shared/utils/text.ts";
import { Repo } from "../repo.ts";
import { Runs, type GitStop } from "../runs.ts";
import { Texts } from "../texts.ts";
import { Git } from "../../../../lib/git.ts";
import { Steps } from "../step.ts";

export interface GitCommitOptions {
  cwd: string;
  head: string;
  tree: string;
  subject: string;
  body: string;
  isAmend: boolean;
  isPush: boolean;
  onChange: () => void;
}

const COMMIT_MS = 5 * 60 * 1000;
const LOCK_PREFIX = "commit:";

const placeOf = (repo: GitRepo, sha: string): string =>
  repo.isDetached ? `${sha}, a detached HEAD` : `${sha} on ${repo.label}`;

const whyRefused = (said: string): string => {
  if (/^fatal:/m.test(said)) return "The commit failed";
  if (/commit-msg/.test(said)) return "The repo's commit-msg hook refused";
  if (/pre-commit/.test(said)) return "The repo's pre-commit hook refused";
  return "A hook of the repo refused";
};

const leftNote = async (before: GitRepo, after: GitRepo): Promise<string | undefined> => {
  const left = after.work.length;
  if (!left) return undefined;
  const partial = before.work.filter((one) => one.box === "mix");
  const [only] = partial;
  if (partial.length !== 1 || !only || !after.work.some((one) => one.path === only.path)) {
    return `${plural(left, "change")} ${left === 1 ? "stays" : "stay"} in the working tree.`;
  }
  const [head, disk] = await Promise.all([
    Texts.atSpec(after.root, `HEAD:${only.path}`),
    Texts.onDisk(after.root, only.path),
  ]);
  const hunks = head && disk ? Lines.changes(Lines.split(head.text), Lines.split(disk.text)).length : 0;
  const others = left - 1;
  const what = `${plural(hunks, "hunk")} of ${only.path}`;
  return others
    ? `${what} and ${plural(others, "other change")} stay in the working tree.`
    : `${what} ${hunks === 1 ? "stays" : "stay"} in the working tree.`;
};

const commit = async ({
  body,
  cwd,
  head,
  isAmend,
  isPush,
  onChange,
  subject,
  tree,
}: GitCommitOptions): Promise<GitLanding> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo") throw Runs.refuse("This folder is not a git repository.");
  const { repo } = read;
  if (repo.sha !== head)
    throw Runs.refuse("The branch moved since this was shown, so nothing ran. Look again, then press.");
  if (repo.tree !== tree)
    throw Runs.refuse("What is staged changed since this was shown, so nothing ran. Look again, then press.");
  const staged = repo.work.filter((one) => one.box !== "off").length;
  if (!staged && !isAmend) throw Runs.refuse("Nothing is staged.");
  if (!subject.trim()) throw Runs.refuse("A commit needs a subject.");
  if (isAmend && repo.last?.remotes.length) throw Runs.refuse("That commit is already on a remote.");
  if (isPush && repo.commitPush?.kind === "blocked") throw Runs.refuse(`${repo.commitPush.why}.`);

  const message = `${[subject.trim(), body.trim()].filter(Boolean).join("\n\n")}\n`;
  const call = {
    args: ["-C", repo.root, "commit", ...(isAmend ? ["--amend"] : []), "-F", "-"],
    input: message,
    timeoutMs: COMMIT_MS,
  };
  const landing = Runs.begin(repo.root, {
    meta: `${plural(staged, "file")} · ${repo.label}`,
    steps: [{ command: Steps.printed(call), label: "Commit", mark: "todo", sub: "runs the repo's hooks" }],
    title: isAmend ? "Amending" : "Committing",
  });

  const run = async (): Promise<void> => {
    Runs.setStep({
      landing,
      index: 0,
      change: {
        answer: repo.hasPreCommit ? "Running the repo's pre-commit hook" : "Committing",
        isLive: true,
        mark: "run",
      },
    });
    onChange();
    const answer = await Git.answer(call);
    const said = Runs.saidBy(answer);
    if (!answer.isOk) {
      Runs.setStep({ landing, index: 0, change: { answer: undefined, isLive: false, mark: "bad", refusal: said } });
      Runs.patch(landing, {
        at: Date.now(),
        intro: `${whyRefused(said)}, so nothing was committed, and the stage and the message are as you left them.`,
        isBad: true,
        meta: "nothing committed · still staged",
        phase: "stopped",
        title: "Commit refused",
      });
      return;
    }
    Runs.setStep({ landing, index: 0, change: { answer: said, isLive: false, mark: "done" } });
    const sha = await Runs.shaOf(repo.root, "HEAD");
    const reread = await Repo.read(cwd);
    if (reread.kind !== "repo") return;
    const after = reread.repo;
    const done = isAmend
      ? { meta: `${repo.last?.short ?? ""} is now ${sha}`, title: "Amended" }
      : { meta: placeOf(after, sha), title: "Committed" };
    if (!isPush) {
      const canUndo = !isAmend && !after.last?.remotes.length;
      Runs.patch(landing, {
        ...done,
        at: Date.now(),
        note: await leftNote(repo, after),
        phase: "done",
        ...(canUndo
          ? {
              undoKind: "commit" as const,
              undoLabel: "Undo commit",
              undoTip: "git reset --soft HEAD~1, so it all comes back staged · ⌘Z",
            }
          : {}),
      });
      return;
    }
    const { planned } = reread;
    const committed = after.isDetached
      ? `${sha} is committed on a detached HEAD.`
      : `${sha} is committed on ${after.label}.`;
    const stopAs = (stop: GitStop): GitStop => ({
      ...stop,
      intro: stop.intro ? `${committed} ${stop.intro}` : committed,
      meta: stop.meta === "nothing changed" ? "committed, not pushed" : stop.meta,
    });
    if (!planned || planned.plan.isOff || after.sha !== (await Git.shaOf(repo.root, "HEAD"))) {
      Runs.patch(landing, { ...done, at: Date.now(), note: await leftNote(repo, after), phase: "done" });
      return;
    }
    landing.steps = [...landing.steps.slice(0, 1), ...planned.plan.panel.steps];
    if (planned.block) {
      Runs.patch(landing, {
        ...stopAs({ intro: planned.plan.panel.intro, meta: "nothing changed" }),
        at: Date.now(),
        isBad: true,
        phase: "stopped",
        retryTip: "Checks the base again",
        title: "Stopped at step 2",
      });
      return;
    }
    Runs.setStep({ landing, index: 1, change: {} });
    await Runs.drive({ at: 1, landing, onChange, planned, stopAs });
  };

  const lock = read.planned ? read.planned.facts.base : `${LOCK_PREFIX}${repo.root}`;
  Runs.hold({ lock, work: run, landing, onChange });
  return landing;
};

const checkAmend = async (cwd: string): Promise<GitLanding | undefined> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo" || !read.repo.last) throw Runs.refuse("There is no commit to amend.");
  const { last, root } = read.repo;
  if (!last.remotes.length) return undefined;
  return Runs.stop(root, {
    intro: `${last.short} is already on ${last.remotes[0]}, so amending it would need a force push, which this face never does. A new commit goes on top instead.`,
    steps: [
      {
        command: Steps.printed({ args: ["-C", root, "branch", "-r", "--contains", last.short] }),
        label: "Check the last commit",
        mark: "bad",
        refusal: last.remotes.join("\n"),
        sub: "it can't be on a remote",
      },
    ],
    title: `Can't amend ${last.short}`,
  });
};

const undo = async (cwd: string, head: string): Promise<{ body: string; subject: string }> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo" || !read.repo.last) throw Runs.refuse("There is no commit to undo.");
  const { last, root, sha } = read.repo;
  if (sha !== head) throw Runs.refuse("The branch moved since this was shown, so nothing ran. Look again, then press.");
  if (last.remotes.length) throw Runs.refuse("That commit is already on a remote, so it can't be undone here.");
  if (!(await Git.shaOf(root, "HEAD~1")))
    throw Runs.refuse("That is the first commit, so there is nothing to go back to.");
  const answer = await Git.answer({ args: ["-C", root, "reset", "--soft", "HEAD~1"] });
  if (!answer.isOk) throw Runs.refuse(answer.stderr.trim() || "git refused to undo the commit.");
  Runs.close(root);
  return { body: last.body, subject: last.subject };
};

export const Commits = { checkAmend, commit, undo };
