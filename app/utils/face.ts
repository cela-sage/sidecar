import { Agent } from "@cela/design";
import type { AgentLook } from "~~/shared/types/look";
import type { Role } from "~~/shared/types/workstream/state";

export interface FaceOf extends AgentLook {
  name: string;
  /** The name its face was drawn from, where it was renamed since. */
  born?: string;
  role: Role | undefined;
  state?: Agent.State;
}

export const ROLE_NAME: Record<Role, string> = {
  EA: "Chief of Staff",
  OA: "Sprout",
  DL: "Domain Lead",
  SL: "Solution Lead",
  AL: "Accountable Lead",
  IC: "Individual Contributor",
};

const RANKS: Record<Role, Agent.Rank> = { AL: "lead", DL: "lead", EA: "chief", IC: "member", OA: "aide", SL: "lead" };

// What Sidecar settled of a face stands over what Ink draws from the name.
export const faceOf = ({ name, born, role, state = "idle", ...look }: FaceOf): Agent => {
  const rank = role ? RANKS[role] : "member";
  return { name, rank, state, ...(born ? window.InkAvatar.look(born, rank) : {}), ...look };
};

export const faceColorOf = (face: FaceOf): Agent.Color => Agent.colorOf(faceOf(face));
