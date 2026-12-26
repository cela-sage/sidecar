import { Unsaid } from "../../../shared/utils/conversation/unsaid.ts";
import { ProjectLeads } from "../project/lead.ts";
import { TaskCaller, type Caller } from "../workstream/caller.ts";

const of = (conversation: string): Caller => {
  if (!Unsaid.is(conversation)) return TaskCaller.of(conversation);
  const seat = ProjectLeads.seatIn(Unsaid.projectOf(conversation));
  return { who: seat.role ?? "UNSEATED", seat };
};

export const PressAuthors = { of };
