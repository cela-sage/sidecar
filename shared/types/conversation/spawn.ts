import type { LeadRole } from "../workstream/state.ts";
import type { VoicePick } from "../../utils/project/index.ts";

export interface SpawnWhere {
  slug?: string;
  project?: string;
}

export interface SpawnRequest extends SpawnWhere {
  text?: string;
  isNew?: true;
  name?: string;
  voice?: VoicePick;
}

export interface Spawned {
  key?: string;
  role?: LeadRole;
  note?: string;
  landed?: true;
}

export type Started = { started: true; key?: string } | { started: false; reason: string };
