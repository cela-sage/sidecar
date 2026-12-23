import type { LeadRole } from "../workstream/state.ts";

export interface SpawnWhere {
  slug?: string;
  project?: string;
}

export interface SpawnRequest extends SpawnWhere {
  text: string;
  name?: string;
}

export interface Spawned {
  key?: string;
  role?: LeadRole;
  note?: string;
  landed?: true;
}

export type Started = { started: true; key?: string } | { started: false; reason: string };
