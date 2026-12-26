import type { ArtifactMeta } from "./artifact.ts";
import type { AskKind, TaskState } from "./workstream/state.ts";

export interface DeskAsk {
  slug: string;
  title: string;
  project?: string;
  thread: string;
  kind: AskKind;
  question: string;
  options: string[];
  from?: string;
  at: string;
  /** When the Domain Lead left it to the Project Lead. */
  climbedAt?: string;
}

export interface DeskTriage {
  asks: DeskAsk[];
}

export interface TaskDescribed {
  description?: string;
}

export interface TaskAssigned {
  state: TaskState;
  project?: string;
  lead?: string;
  starts?: true;
}

export interface TaskChanged extends TaskAssigned {
  meta: ArtifactMeta;
}

export interface TaskRemoved {
  trashed: true;
  stopped: string[];
}

export interface LeadJoined {
  key: string;
  title: string;
}
