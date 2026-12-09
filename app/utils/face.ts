import { Agent } from "@cela/design";
import type { Role } from "~~/shared/types/task";

export interface FaceOf {
  name: string;
  role: Role | undefined;
  state?: Agent.State;
}

const RANKS: Record<Role, Agent.Rank> = { AL: "lead", DL: "lead", EA: "chief", IC: "member", SL: "lead" };

// The rank picks the silhouette, so every face names its role, even as undefined, or one agent draws two faces.
export const faceOf = ({ name, role, state = "idle" }: FaceOf): Agent => ({
  name,
  rank: role ? RANKS[role] : "member",
  state,
});

export const faceColorOf = (face: FaceOf): Agent.Color => Agent.colorOf(faceOf(face));
