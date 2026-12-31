import type { Verdict } from "../../utils/emoji.ts";
import type { Answer } from "../question.ts";
import type { AskKind, Priority, Role, TaskState, Tester, TicketLabel, Who, WorkstreamKind } from "./state.ts";

export const SaidBy = ["assistant", "sidecar"] as const;
export type SaidBy = (typeof SaidBy)[number];

export interface Said {
  at: string;
  who: Who;
  from?: string;
  by?: SaidBy;
  proposedBy?: string;
}

export interface Move {
  was: TaskState;
  now: TaskState;
}

export const ReviewVerdict = ["pass", "back"] as const;
export type ReviewVerdict = (typeof ReviewVerdict)[number];

export interface ChannelWhere {
  kind: "channel";
  slug: string;
  post: string;
}

export type MentionWhere = ChannelWhere | { kind: "conversation"; key: string } | { kind: "ticket"; slug: string };

export type HistoryEntry =
  | (Said & { kind: "turn"; text: string })
  | (Said & { kind: "message"; text: string; to: string; role?: Role })
  | (Said & { kind: "no-lead"; why: string })
  | (Said & { kind: "onboard"; project: string; told?: string })
  | (Said & { kind: "state"; move: Move; reason?: string; on?: string; testing?: Tester[] })
  | (Said & { kind: "ticket"; label?: TicketLabel; priority?: Priority; bug?: boolean; team?: string })
  | (Said & { kind: "review"; step: Tester; verdict: ReviewVerdict; note?: string; move?: Move })
  | (Said & { kind: "assign"; project: string; move?: Move })
  | (Said & { kind: "content"; parts: string[] })
  | (Said & { kind: "ask"; thread: string; ask: AskKind; text: string; options: Answer[]; again?: true; move?: Move })
  | (Said & { kind: "withdraw"; thread: string; ask: AskKind; text: string; move?: Move })
  | (Said & { kind: "judge"; thread: string; text: string; pick?: number; settled?: true; move?: Move })
  | (Said & {
      kind: "decide";
      thread: string;
      ask: AskKind;
      text: string;
      option?: number;
      move?: Move;
      recordedBy?: string;
    })
  | (Said & { kind: "rename"; was: string; now: string })
  | (Said & { kind: "describe"; was?: string; now?: string })
  | (Said & { kind: "kind"; now: WorkstreamKind })
  | (Said & { kind: "domain"; was?: string; now: string })
  | (Said & { kind: "allocate"; key: string; tokens: number })
  | (Said & { kind: "raise"; key: string; model: string; effort: string; tokens: number })
  | (Said & { kind: "hired"; team: string; text: string })
  | (Said & { kind: "remove"; stopped: string[] })
  | (Said & { kind: "offline"; name: string })
  | (Said & { kind: "mention"; where: MentionWhere; source: string })
  | (Said & { kind: "answer"; where: ChannelWhere; asked: string; text: string; source: string; verdict?: Verdict })
  | (Said & { kind: "read" });

export type HistoryKind = HistoryEntry["kind"];

export interface TaskStands {
  text: string;
  at: string;
  count: number;
}

export interface TaskDecided {
  text: string;
  state: TaskState;
  told: boolean;
}
