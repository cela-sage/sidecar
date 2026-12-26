import { Unsaid } from "../../../shared/utils/conversation/unsaid.ts";
import { ProjectLeads } from "../project/lead.ts";
import { TaskCaller, type Caller } from "../workstream/caller.ts";

// Only Sidecar writes in a chat that has not begun, in the name of whoever it will be with.
const of = (conversation: string): Caller => {
  if (!Unsaid.is(conversation)) return TaskCaller.of(conversation);
  const seat = ProjectLeads.seatIn(Unsaid.projectOf(conversation));
  return { who: seat.role ?? "UNSEATED", seat };
};

export const PressAuthors = { of };
