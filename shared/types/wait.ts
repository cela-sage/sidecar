export const FollowedEvent = [
  "pull.merged",
  "pull.shipped",
  "pull.closed",
  "pull.checked",
  "ticket.done",
  "agent.done",
] as const;
export type FollowedEvent = (typeof FollowedEvent)[number];

export const WaitEvent = [...FollowedEvent, "date.comes"] as const;
export type WaitEvent = (typeof WaitEvent)[number];

export interface Waited {
  event: WaitEvent;
  of: string;
  about?: string;
}

export interface WaitVerdict {
  isMet: boolean;
  line: string;
}

export interface Wait extends Waited {
  id: string;
  key: string;
  at: number;
  ended?: WaitVerdict & { at: number; isTold?: boolean };
}

export interface Reminder {
  id: string;
  key: string;
  about: string;
  at: number;
  project?: string;
}
