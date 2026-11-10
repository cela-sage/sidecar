import type { LeadRole } from "./task.ts";

export interface SpawnWhere {
  slug?: string;
  project?: string;
}

export interface SpawnRequest extends SpawnWhere {
  text: string;
}

export interface Spawned {
  key?: string;
  role?: LeadRole;
  note?: string;
  landed?: true;
}
