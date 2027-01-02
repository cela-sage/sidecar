import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { ReviewVerdict } from "../../../shared/types/workstream/history.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { filled } from "../../../shared/utils/filled.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskRecord } from "../tasks/record.ts";

export interface ReviewInput {
  given: string;
  caller: Caller;
  verdict: ReviewVerdict;
  note?: string;
}

const judge = ({ given, caller, verdict, note = "" }: ReviewInput): TaskFile => {
  const file = TaskFiles.open(given);
  const was = file.task.state;
  if (!Workstreams.awaitsYou(file.task))
    throw new Refusal(`${file.slug} is ${was}, and only a finished ticket is signed off or sent back`, 2);
  if (caller.who !== "YOU")
    throw new Refusal(`only ${SidecarConfig.user()} signs ${file.slug} off or sends it back`, 2);
  const said = note.trim();
  if (verdict === "back" && !said) throw new Refusal("a ticket goes back with a note that says what is wrong", 2);
  const now = Workstreams.JUDGED[verdict];
  const next = TaskFiles.restamp(file, { ...file.task, state: now });
  TaskRecord.append(next, {
    ...TaskRecord.saidBy(caller),
    kind: "review",
    verdict,
    ...filled({ note: said }),
    move: { was, now },
  });
  return next;
};

export const Reviews = { judge };
