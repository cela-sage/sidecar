import type { ArtifactMeta } from "./artifact.ts";
import type { Answer } from "./question.ts";
import type { AskKind, TaskState } from "./workstream/state.ts";

export interface DeskAsk {
  slug: string;
  title: string;
  project?: string;
  thread: string;
  kind: AskKind;
  question: string;
  options: Answer[];
  from?: string;
  at: string;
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
