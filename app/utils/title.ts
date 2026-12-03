import type { Agent } from "@cela/design";
import type { Role } from "~~/shared/types/task";

const RANKS: Record<Role, Agent.Rank> = { AL: "lead", DL: "lead", EA: "chief", IC: "member", SL: "lead" };

export const rankOf = (role?: Role): Agent.Rank | undefined => (role ? RANKS[role] : undefined);
