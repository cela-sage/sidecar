import { Agent } from "@cela/design";
import type { AgentPresence } from "~~/shared/types/conversation/status";
import type { AgentLook } from "~~/shared/types/look";
import type { ProjectLead, Role } from "~~/shared/types/workstream/state";

export interface FaceOf extends AgentLook {
  name: string;
  /** The name its face was drawn from, where it was renamed since. */
  born?: string;
  role: Role | undefined;
  state?: Agent.State;
}

export const ROLE_NAME: Record<Role, string> = {
  EA: "Chief of Staff",
  PL: "Project Lead",
  OA: "Sprout",
  DL: "Domain Lead",
  AL: "Accountable Lead",
  IC: "Individual Contributor",
};

const RANKS: Record<Role, Agent.Rank> = {
  EA: "chief",
  PL: "project",
  OA: "aide",
  DL: "lead",
  AL: "lead",
  IC: "member",
};

// What Sidecar settled of a face stands over what Ink draws from the name.
export const faceOf = ({ name, born, role, state = "idle", ...look }: FaceOf): Agent => {
  const rank = role ? RANKS[role] : "member";
  return { name, rank, state, ...(born ? window.InkAvatar.look(born, rank) : {}), ...look };
};

/** Chief of Staff and a Project Lead never sleep, since they answer whoever is up. */
export const isShut = (role: Role | undefined, presence: AgentPresence = "online"): boolean =>
  role !== "EA" && role !== "PL" && presence !== "online";

export const faceColorOf = (face: FaceOf): Agent.Color => Agent.colorOf(faceOf(face));

/** The one color a project has: its lead wears it, and so does its icon. */
export const projectColorOf = ({ name = ROLE_NAME.PL, ...colors }: Partial<ProjectLead> = {}): Agent.Color =>
  faceColorOf({ name, role: "PL", ...filled({ color: Palette.wornBy(colors) }) });

export const projectLeadFace = (lead?: ProjectLead): Agent =>
  faceOf({ name: lead?.name ?? ROLE_NAME.PL, role: "PL", color: projectColorOf(lead) });
