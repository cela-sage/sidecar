import { Agent } from "@cela/design";
import type { AgentPresence } from "~~/shared/types/conversation/status";
import type { AgentLook } from "~~/shared/types/look";
import type { ProjectLead, Role } from "~~/shared/types/workstream/state";
import { AgentRanks } from "~~/shared/utils/look/rank";

export interface FaceOf extends AgentLook {
  name: string;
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

export const faceOf = ({ name, born, role, state = "idle", ...look }: FaceOf): Agent => {
  const rank = AgentRanks.of(role);
  return { name, rank, state, ...(born ? window.InkAvatar.look(born, rank) : {}), ...look };
};

/** Chief of Staff and a Project Lead never sleep, since they answer whoever is up. */
export const isShut = (role: Role | undefined, presence: AgentPresence = "online"): boolean =>
  role !== "EA" && role !== "PL" && presence !== "online";

export const faceColorOf = (face: FaceOf): Agent.Color => Agent.colorOf(faceOf(face));

export const projectColorOf = ({ name = ROLE_NAME.PL, ...colors }: Partial<ProjectLead> = {}): Agent.Color =>
  faceColorOf({ name, role: "PL", ...filled({ color: Palette.wornBy(colors) }) });

export const projectLeadFace = (lead?: ProjectLead): Agent =>
  faceOf({ name: lead?.name ?? ROLE_NAME.PL, role: "PL", color: projectColorOf(lead) });
