/** One emoji under a message, with who put it there. */
export interface ReactionItem {
  emoji: string;
  code?: string;
  count: number;
  own: boolean;
  names: string;
  /** Everyone who reacted has left. */
  gone: boolean;
}
