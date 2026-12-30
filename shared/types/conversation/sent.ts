export type SentAnswer =
  { isSent: false } | { isSent: true; isHandover: boolean; isHis: boolean; isNote: boolean; isRaised: boolean };

export interface OwedWords {
  at: number;
  text: string;
  isNote: boolean;
  isHandover?: boolean;
  isRaised?: boolean;
}
