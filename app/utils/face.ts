import { Agent } from "@cela/design";
import type { Role } from "~~/shared/types/workstream/state";

export interface FaceOf {
  name: string;
  role: Role | undefined;
  state?: Agent.State;
}

export const ROLE_NAME: Record<Role, string> = {
  EA: "Chief of Staff",
  DL: "Domain Lead",
  SL: "Solution Lead",
  AL: "Accountable Lead",
  IC: "Individual Contributor",
};

const RANKS: Record<Role, Agent.Rank> = { AL: "lead", DL: "lead", EA: "chief", IC: "member", SL: "lead" };

// The rank no longer picks the silhouette, since a lead and a member draw from the same five, but only the chief draws the tile, so every face still names its role.
export const faceOf = ({ name, role, state = "idle" }: FaceOf): Agent => ({
  name,
  rank: role ? RANKS[role] : "member",
  state,
});

export const faceColorOf = (face: FaceOf): Agent.Color => Agent.colorOf(faceOf(face));
