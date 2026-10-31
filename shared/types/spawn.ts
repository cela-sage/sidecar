import type { LeadRole } from "./task.ts";

export interface SpawnRequest {
  text: string;
  slug?: string;
  project?: string;
}

export interface Spawned {
  key?: string;
  role?: LeadRole;
}
