import type { LeadRole } from "../workstream/state.ts";
import type { VoicePick } from "../../utils/project/index.ts";

export interface SpawnWhere {
  slug?: string;
  project?: string;
}

export interface SpawnRequest extends SpawnWhere {
  text?: string;
  /** A Domain Lead that starts with its project, before the user asked it anything. */
  isNew?: true;
  name?: string;
  /** How it texts from its first message on, for a lead that starts with the project. */
  voice?: VoicePick;
}

export interface Spawned {
  key?: string;
  role?: LeadRole;
  note?: string;
  landed?: true;
}

export type Started = { started: true; key?: string } | { started: false; reason: string };
