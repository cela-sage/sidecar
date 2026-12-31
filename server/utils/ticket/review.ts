import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { ReviewVerdict } from "../../../shared/types/workstream/history.ts";
import type { ArtifactTask, TaskFile, TaskState, Tester } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { andList } from "../../../shared/utils/text.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskRecord } from "../tasks/record.ts";
import { TicketTasks } from "./card/tasks.ts";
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

const demandProof = ({ slug }: TaskFile, caller: Caller): void => {
  const isBuilder = caller.who === "AL" || caller.who === "IC";
  if (!isBuilder || TicketComments.hasProof(slug)) return;
  throw new Refusal(
    `${slug} is done once ${SidecarConfig.user()} can see what came of it. Attach a picture or a recording of it in the running app, or the design, document or file itself, to a \`receipt\` comment. Where nothing shows, paste the lines of the log or output that prove it there, in a fenced block. For something looked up or published, link its page there. Then say \`done\` again`,
    2,
  );
};

const demandTicked = ({ slug }: TaskFile, caller: Caller): void => {
  const left = TicketTasks.of(slug).tasks.filter(({ state }) => state !== "done");
  if (caller.who === "YOU" || !left.length) return;
  throw new Refusal(
    `the card of ${slug} still shows ${andList(left.map(({ name }) => `"${name}"`))} as open. Mark what is done with \`tasks\`, or leave out what nobody does with \`whole\`, then say \`done\` again`,
    2,
  );
};

const landing = async ({ file, state, caller }: LandingAsked): Promise<Pick<ArtifactTask, "review" | "state">> => {
  const [first] = file.task.testing ?? [];
  const handsOff = state === "review" || (state === "finished" && caller.who !== "YOU");
  if (!Workstreams.isTicket(file.task) || !handsOff) return { state };
  demandTicked(file, caller);
  demandProof(file, caller);
  if (!first) return { state: "finished" };
  const handoff = join(dirname(file.path), `${Workstreams.handoffOf(file.slug)}.md`);
  if (!TicketComments.has(file.slug, "handoff") && !existsSync(handoff))
    throw new Refusal(
      `${file.slug} goes to review with a handover. Add a brief \`handoff\` comment with what you built, the passed IC gates and any manual steps, then say \`done\` again`,
      2,
    );
  await TicketWorktrees.demandLanded({ slug: file.slug, ...filled({ team: file.task.team }), caller });
  return { state: "review", review: first };
};

const stepOf = ({ task, slug }: TaskFile, caller: Caller): Tester => {
  const was = task.state;
  const isSignOff = was === "finished" && Workstreams.isTicket(task);
  if (isSignOff && caller.who !== "YOU")
    throw new Refusal(`${slug} is finished, and only ${SidecarConfig.user()} signs it off or sends it back`, 2);
  if (isSignOff) return "you";
  if (was !== "review" || !task.review) throw new Refusal(`${slug} is ${was}, so it has no review step to judge`, 2);
  return task.review;
};

const judge = ({ given, caller, verdict, note = "" }: ReviewInput): TaskFile => {
  const file = TaskFiles.open(given);
  const was = file.task.state;
  const step = stepOf(file, caller);
  if (step !== "qa" && caller.who !== "YOU")
    throw new Refusal(`the ${STEP_NAME[step]} step of ${file.slug} is ${SidecarConfig.user()}'s`, 2);
  const said = note.trim();
  if (verdict === "back" && !said) throw new Refusal("a ticket goes back with a note that says what is wrong", 2);
  if (step === "qa" && caller.who !== "YOU") {
    const report = join(dirname(file.path), `${Workstreams.qaOf(file.slug)}.md`);
    if (!TicketComments.has(file.slug, "qa") && !existsSync(report))
      throw new Refusal(
        `${file.slug} closes QA with a receipt comment. Add a \`qa\` comment with your brief verdict and your user-side receipts, then \`${verdict}\` again`,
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
    ...filled({ note: said }),
    ...(was === now ? {} : { move: { was, now } }),
  });
  return next;
};

export const Reviews = { STEP_NAME, judge, landing };
