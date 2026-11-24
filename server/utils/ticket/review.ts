import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { ReviewVerdict } from "../../../shared/types/history.ts";
import type { ArtifactTask, TaskFile, TaskState, Tester } from "../../../shared/types/task.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import type { Caller } from "../tasks/caller.ts";
import { TaskFiles } from "../tasks/file.ts";
import { TaskRecord } from "../tasks/record.ts";
import { TicketWorktrees } from "./worktree.ts";

export interface ReviewInput {
  given: string;
  caller: Caller;
  verdict: ReviewVerdict;
  note?: string;
}

export interface LandingAsked {
  file: TaskFile;
  state: TaskState;
  caller: Caller;
}

const STEP_NAME: Record<Tester, string> = { qa: "QA", you: "review", pr: "PR" };

// A lead that finishes a ticket hands it to its first tester, so finished is reached only through the review or with no tester set.
const landing = ({ file, state, caller }: LandingAsked): Pick<ArtifactTask, "review" | "state"> => {
  const [first] = file.task.testing ?? [];
  const handsOff = state === "review" || (state === "finished" && caller.who !== "YOU");
  if (!Workstreams.isTicket(file.task) || !handsOff) return { state };
  if (!first) return { state: "finished" };
  const handoff = join(dirname(file.path), `${Workstreams.handoffOf(file.slug)}.md`);
  if (!existsSync(handoff))
    throw new Refusal(
      `${file.slug} goes to review with its handoff. Write what you built, how to check it and what is left to ${handoff}, then say done again`,
      2,
    );
  TicketWorktrees.demandLanded({ slug: file.slug, ...(file.task.team ? { team: file.task.team } : {}), caller });
  return { state: "review", review: first };
};

const afterOf = ({ review, testing = [] }: ArtifactTask): Tester | undefined =>
  review ? testing[testing.indexOf(review) + 1] : undefined;

// The user's own accept or merge is the sign-off, so only a review that ends on QA leaves the ticket in Done.
const closedBy = (step: Tester): TaskState => (step === "qa" ? "finished" : "archived");

// Until the user signs a finished ticket off, the sign-off is a review step of their own, which only sends back.
const stepOf = ({ task, slug }: TaskFile, { verdict, caller }: Pick<ReviewInput, "verdict" | "caller">): Tester => {
  const was = task.state;
  const isSignOff = was === "finished" && verdict === "back" && Workstreams.isTicket(task);
  if (isSignOff && caller.who !== "YOU")
    throw new Refusal(`${slug} is finished, and only ${SidecarConfig.user()} sends it back before the sign-off`, 2);
  if (isSignOff) return "you";
  if (was !== "review" || !task.review) throw new Refusal(`${slug} is ${was}, so it has no review step to judge`, 2);
  return task.review;
};

const judge = ({ given, caller, verdict, note = "" }: ReviewInput): TaskFile => {
  const file = TaskFiles.open(given);
  const was = file.task.state;
  const step = stepOf(file, { verdict, caller });
  if (step !== "qa" && caller.who !== "YOU")
    throw new Refusal(`the ${STEP_NAME[step]} step of ${file.slug} is ${SidecarConfig.user()}'s`, 2);
  const said = note.trim();
  if (verdict === "back" && !said) throw new Refusal("a ticket goes back with a note that says what is wrong", 2);
  const following = verdict === "pass" ? afterOf(file.task) : undefined;
  const passed = following ? "review" : closedBy(step);
  const now = verdict === "back" ? "todo" : passed;
  const next = TaskFiles.restamp(file, { ...file.task, state: now, review: following });
  TaskRecord.append(next, {
    ...TaskRecord.saidBy(caller),
    kind: "review",
    step,
    verdict,
    ...(said ? { note: said } : {}),
    ...(was === now ? {} : { move: { was, now } }),
  });
  return next;
};

export const Reviews = { STEP_NAME, judge, landing };
