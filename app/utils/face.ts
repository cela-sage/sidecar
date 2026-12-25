import { Agent } from "@cela/design";
import type { Role } from "~~/shared/types/workstream/state";

export interface FaceOf {
  name: string;
  /** The name its face was drawn from, where it was renamed since. */
  born?: string;
  role: Role | undefined;
  state?: Agent.State;
}

export const ROLE_NAME: Record<Role, string> = {
  EA: "Chief of Staff",
  OA: "Little Chief of Staff",
  DL: "Domain Lead",
  SL: "Solution Lead",
  AL: "Accountable Lead",
  IC: "Individual Contributor",
};

const RANKS: Record<Role, Agent.Rank> = { AL: "lead", DL: "lead", EA: "chief", IC: "member", OA: "chief", SL: "lead" };

// The rank no longer picks the silhouette, since a lead and a member draw from the same five, but only the chief draws the tile, so every face still names its role.
export const faceOf = ({ name, born, role, state = "idle" }: FaceOf): Agent => {
  const rank = role ? RANKS[role] : "member";
  return { name, rank, state, ...(born ? window.InkAvatar.look(born, rank) : {}) };
};

export const faceColorOf = (face: FaceOf): Agent.Color => Agent.colorOf(faceOf(face));
