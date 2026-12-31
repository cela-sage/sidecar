import type { ArtifactTask, TaskAsk } from "./workstream/state.ts";
import type { WebTrail } from "./web.ts";
import type { TicketCost } from "./workstream/cost.ts";

export type ArtifactFormat = "html" | "ipynb" | "md" | "media";
export type ArtifactKind = "page" | "plan" | "document" | "file" | "web";

// `threadCount` and not `threads`, which ArtifactDetail has for the array itself.
export interface ArtifactMeta {
  slug: string;
  title: string;
  description?: string;
  url?: string;
  updated?: string;
  path: string;
  format: ArtifactFormat;
  kind: ArtifactKind;
  threadCount?: number;
  preview?: string;
  task?: ArtifactTask;
  cost?: TicketCost;
}

export interface ThreadAnchor {
  label?: string;
  page?: string;
  quote?: string;
  sel?: string;
  text?: string;
}

export interface ThreadReply {
  id: string;
  by: string;
  at: string;
  body: string;
}

export interface ReviewThread {
  id: string;
  n: number;
  by: string;
  at: string;
  updated?: string;
  body: string;
  status: "open" | "resolved";
  anchor?: ThreadAnchor;
  replies: ThreadReply[];
  ask?: TaskAsk;
}

export interface ArtifactDetail extends ArtifactMeta {
  threads: ReviewThread[];
  trail?: WebTrail;
}

export type ArtifactEditAction = "accept" | "apply" | "revert";

export interface ArtifactEditReply {
  id?: string;
}

export interface ArtifactUpload {
  name: string;
  link: string;
}

export interface ArtifactReviewReply {
  thread: ReviewThread;
  threads: ReviewThread[];
}
