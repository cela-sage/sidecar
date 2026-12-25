import type { AgentFace, Presence } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";
import type { Mark } from "./seat.ts";

export interface AgentCardInfo {
  key?: string;
  name: string;
  face?: AgentFace;
  role?: Role;
  project?: string;
  domain?: string;
  team?: string;
  work: string;
  mark: Mark;
  presence?: Presence;
  step?: string;
  joined?: string;
}
