import type { Presence } from "~~/shared/types/session";
import type { Role } from "~~/shared/types/task";
import type { Mark } from "./org.ts";

export interface AgentCardInfo {
  key?: string;
  name: string;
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
