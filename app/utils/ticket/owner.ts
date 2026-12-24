import type { Speaker } from "~/utils/channel/cast";
import type { LiveSession } from "~~/shared/types/conversation/status";
import type { ArtifactTask } from "~~/shared/types/workstream/state";
import { TicketOwner } from "../../../shared/utils/ticket/owner.ts";
import { ChannelCast } from "../channel/cast.ts";
import { ROLE_NAME } from "../face.ts";

const CHIEF: Speaker = {
  isMember: true,
  key: "",
  kind: "assistant",
  name: ROLE_NAME.EA,
  presence: "online",
  role: "EA",
  work: "",
};

/** Whose face a ticket wears, which is Chief of Staff's until a lead has it. */
const of = (task: ArtifactTask, sessions: LiveSession[]): Speaker => {
  const held = TicketOwner.of(task, sessions);
  return (held && ChannelCast.castOf({ members: [], removed: [] }, [held]).get(held.key)) ?? CHIEF;
};

export const TicketFace = { of };
