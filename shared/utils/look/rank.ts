import type { InkAvatarRank } from "@cela/design/utils/ink-avatar";
import type { Role } from "../../types/workstream/state.ts";

const RANKS: Record<Role, InkAvatarRank> = {
  EA: "chief",
  PL: "project",
  OA: "aide",
  DL: "lead",
  AL: "lead",
  IC: "member",
};

const of = (role?: Role): InkAvatarRank => (role ? RANKS[role] : "member");

export const AgentRanks = { of };
