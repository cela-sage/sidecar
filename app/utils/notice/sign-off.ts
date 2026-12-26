import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { TaskMeta } from "../workstream/look.ts";
import { ChannelCast } from "../channel/cast.ts";
import { Tasks } from "../workstream/look.ts";
import type { SignOffCard } from "./card/kind";

export interface SignOffCardOptions {
  meta: TaskMeta;
  name: string;
  sessions: LiveSession[];
}

const cardOf = ({ meta, name, sessions }: SignOffCardOptions): SignOffCard => {
  const { project, team } = meta.task;
  const [lead] = team
    ? sessions.filter(({ seat }) => seat?.role === "AL" && seat.team === team).sort(Tasks.agentOrder)
    : [];
  const speaker = lead && ChannelCast.speakerIn({ key: lead.key, sessions });
  return {
    id: `sign-off:${meta.slug}`,
    kind: "signOff",
    at: meta.updated ?? "",
    name: speaker?.name ?? name,
    where: "",
    ...filled({ project }),
    text: meta.title,
    ...filled({ speaker }),
    slug: meta.slug,
  };
};

export const SignOffs = { cardOf };
