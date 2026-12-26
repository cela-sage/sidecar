export type SentAnswer = { isSent: false } | { isSent: true; isHis: boolean; isNote: boolean; isRaised: boolean };

export interface OwedWords {
  at: number;
  text: string;
  isNote: boolean;
  isRaised?: boolean;
}
