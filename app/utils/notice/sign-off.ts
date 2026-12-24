import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { TaskMeta } from "../workstream/look.ts";
import { ChannelCast } from "../channel/cast.ts";
import { Tasks } from "../workstream/look.ts";
import type { SignOffCard } from "./cards.ts";

export interface SignOffCardOptions {
  meta: TaskMeta;
  /** Who asks where its team has no lead. */
  name: string;
  sessions: LiveSession[];
}

/** A finished ticket asks for itself, through the lead of its team. */
const cardOf = ({ meta, name, sessions }: SignOffCardOptions): SignOffCard => {
  const { project, team } = meta.task;
  const [lead] = team
    ? sessions.filter(({ seat }) => seat?.role === "AL" && seat.team === team).sort(Tasks.agentOrder)
    : [];
  const speaker = lead && ChannelCast.speaker(ChannelCast.castOf({ members: [], removed: [] }, sessions), lead.key);
  return {
    id: `sign-off:${meta.slug}`,
    kind: "signOff",
    at: meta.updated ?? "",
    name: speaker?.name ?? name,
    where: "",
    ...(project ? { project } : {}),
    text: meta.title,
    ...(speaker ? { speaker } : {}),
    slug: meta.slug,
  };
};

export const SignOffs = { cardOf };
