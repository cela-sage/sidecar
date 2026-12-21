import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { ReviewVerdict } from "../../../shared/types/workstream/history.ts";
import type { ArtifactTask, TaskFile, TaskState, Tester } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskRecord } from "../tasks/record.ts";
import { TicketComments } from "./comments.ts";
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
const landing = async ({ file, state, caller }: LandingAsked): Promise<Pick<ArtifactTask, "review" | "state">> => {
  const [first] = file.task.testing ?? [];
  const handsOff = state === "review" || (state === "finished" && caller.who !== "YOU");
  if (!Workstreams.isTicket(file.task) || !handsOff) return { state };
  if (!first) return { state: "finished" };
  const handoff = join(dirname(file.path), `${Workstreams.handoffOf(file.slug)}.md`);
  if (!TicketComments.has(file.slug, "handoff") && !existsSync(handoff))
    throw new Refusal(
      `${file.slug} goes to review with a handover comment. Post what you built, passed IC gates, and any manual steps with: sidecar task ${file.slug} comment "<brief handover>" --kind handoff, then run done again`,
      2,
    );
  await TicketWorktrees.demandLanded({ slug: file.slug, ...(file.task.team ? { team: file.task.team } : {}), caller });
  return { state: "review", review: first };
};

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
  if (step === "qa" && caller.who !== "YOU") {
    const report = join(dirname(file.path), `${Workstreams.qaOf(file.slug)}.md`);
    if (!TicketComments.has(file.slug, "qa") && !existsSync(report))
      throw new Refusal(
        `${file.slug} closes QA with a receipt comment. Attach your user-side receipts with: sidecar task ${file.slug} comment "<brief verdict & receipts>" --kind qa [--attach <file>], then run ${verdict} again`,
        2,
      );
  }
  const { state: now, review } = Workstreams.judged(file.task, verdict);
  const next = TaskFiles.restamp(file, { ...file.task, state: now, review });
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
