export type SentAnswer = { isSent: false } | { isSent: true; isHis: boolean; isNote: boolean; isRaised: boolean };

/** Something the user wrote an agent, which is a whole note where they wrote it in a channel or on a ticket. */
export interface OwedWords {
  at: number;
  text: string;
  isNote: boolean;
  /** Sidecar noticed it, and the user hears of it from the agent first. */
  isRaised?: boolean;
}
