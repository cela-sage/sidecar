export type SentAnswer = { isSent: false } | { isSent: true; isHis: boolean; isNote: boolean };

/** Something the user wrote an agent, which is a whole note where they wrote it in a channel or on a ticket. */
export interface OwedWords {
  at: number;
  text: string;
  isNote: boolean;
}

/** What to ask of an agent that would end its turn with the user unanswered. */
export interface OwedAnswer {
  ask?: string;
}
