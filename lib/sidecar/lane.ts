import type { HistoryEntry } from "../../shared/types/history.ts";
import type { TaskFile } from "../../shared/types/task.ts";
import type { AskThread } from "./threads.ts";

export interface LaneFiled {
  file: TaskFile;
}

export interface LaneShown extends LaneFiled {
  entries: HistoryEntry[];
  asks: AskThread[];
}

export interface LaneAsked extends LaneFiled {
  n: string;
  decisions: HistoryEntry[];
  raised: "page" | "mac";
}

export interface LaneDecided extends LaneFiled {
  text: string;
  told: boolean;
  asker?: string;
}

export interface LaneJudged extends LaneFiled {
  settled?: LaneDecided;
}

export interface LaneCreated {
  slug: string;
}

export interface LaneHeard {
  slugs: string[];
}
