import type { Speaker } from "~/utils/channel/cast";
import type { AgentFace, LiveSession } from "~~/shared/types/conversation/status";
import type { ArtifactTask } from "~~/shared/types/workstream/state";
import { TicketOwner } from "../../../shared/utils/ticket/owner.ts";
import { ChannelCast } from "../channel/cast.ts";

export interface TicketFaceOptions {
  lead: AgentFace;
  sessions: LiveSession[];
  task: ArtifactTask;
}

const speakerOf = (session: LiveSession): Speaker => ChannelCast.speakerIn({ key: session.key, sessions: [session] });

const of = ({ lead, sessions, task }: TicketFaceOptions): Speaker => {
  const held = TicketOwner.of(task, sessions);
  if (held) return speakerOf(held);
  return {
    face: lead,
    isMember: true,
    key: "",
    kind: "agent",
    name: lead.name,
    presence: "online",
    role: "PL",
    work: "",
  };
};

export const TicketFace = { of, speakerOf };
