export const WaitEvent = ["pull.merged", "pull.closed", "pull.checked", "ticket.done", "agent.done"] as const;
export type WaitEvent = (typeof WaitEvent)[number];

export interface Waited {
  event: WaitEvent;
  of: string;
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
