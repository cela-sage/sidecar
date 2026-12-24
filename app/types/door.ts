import type { AttachedFile } from "~~/shared/types/file";
import type { SpawnWhere } from "~~/shared/types/conversation/spawn";
import type { TaskState } from "~~/shared/types/workstream/state";
import type { LeadStart } from "~/stores/project/creation";
import type { DoorReply, DoorStep } from "~/utils/door";

export interface DoorTarget {
  kind: "assistant";
  key?: string;
  project?: string;
}
export type DoorMode = DoorTarget["kind"] | "new";

export type DoorContext =
  { kind: "task"; slug: string; title: string } | { kind: "conversation"; key: string; title: string };

export interface DoorReceipt {
  slug: string;
  title: string;
  was: TaskState;
  now: TaskState;
  isUndone?: boolean;
}

export interface DoorExchange {
  id: string;
  to?: string;
  project?: string;
  text: string;
  step: DoorStep;
  isQueued?: boolean;
  isFolded?: boolean;
  answer?: DoorReply[];
  isWaking?: boolean;
  failure?: string;
  receipts: DoorReceipt[];
}

export interface FirstStatus {
  project: string;
  summary: string;
  domains: { lead: string; state: LeadStart["state"]; title: string }[];
}

export interface DoorSend {
  text: string;
  context?: DoorContext;
  files?: AttachedFile[];
  where?: SpawnWhere;
}
