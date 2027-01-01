import type { AgentFace, LiveSession } from "../../../shared/types/conversation/status.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";
import { Projects } from "../../../lib/project/store.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { ProjectLeads } from "../project/lead.ts";

/** Who a notification is from: their face, their name and where they work. */
export interface Speaker {
  face: AgentFace;
  key: string;
  name: string;
  role?: Role;
  where?: string;
}

const CHIEF = { face: { name: "Chief of Staff" }, key: "chief", name: "Chief of Staff", role: "EA" } satisfies Speaker;
const LEAD = "Project Lead";

const of = (sessions: LiveSession[], from = ""): Speaker => {
  const session = sessions.find(({ key, name }) => key === from || name === from);
  const { project, role } = session?.seat ?? {};
  const face = session?.agent ?? Faces.all().get(from) ?? { name: session?.name ?? (from || "An agent") };
  const where = role === "OA" ? session?.name : Projects.find(project)?.name;
  return {
    face,
    key: session?.key ?? from,
    name: (role && Seated.CALLED[role]) ?? face.name,
    ...filled({ role, where }),
  };
};

const leading = (sessions: LiveSession[], project = ProjectLeads.home()?.key): Speaker => {
  const lead = ProjectLeads.lasting(project, sessions);
  if (lead) return of(sessions, lead.key);
  const home = Projects.find(project);
  const name = home?.lead?.name ?? LEAD;
  return { face: { name }, key: `lead:${project ?? ""}`, name, role: "PL", ...filled({ where: home?.name }) };
};

export const Speakers = { CHIEF, leading, of };
