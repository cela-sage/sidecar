import type { Speaker } from "~/utils/channel/cast";
import type { AgentFace, LiveSession } from "~~/shared/types/conversation/status";
import type { ArtifactTask } from "~~/shared/types/workstream/state";
import { TicketOwner } from "../../../shared/utils/ticket/owner.ts";
import { ChannelCast } from "../channel/cast.ts";

export interface TicketFaceOptions {
  /** Who leads the ticket's project. */
  lead: AgentFace;
  sessions: LiveSession[];
  task: ArtifactTask;
}

/** Whose face a ticket wears, which is the Project Lead's until another lead has it. */
const of = ({ lead, sessions, task }: TicketFaceOptions): Speaker => {
  const held = TicketOwner.of(task, sessions);
  const own = held && ChannelCast.castOf({ members: [], removed: [] }, [held]).get(held.key);
  return (
    own ?? {
      face: lead,
      isMember: true,
      key: "",
      kind: "agent",
      name: lead.name,
      presence: "online",
      role: "PL",
      work: "",
    }
  );
};

export const TicketFace = { of };
