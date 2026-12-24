export interface SpotTurn {
  at: number;
  id?: string;
}

// Claude Code gives a conversation's first message no id a rewind can name, so its time names it.
const of = ({ at, id }: SpotTurn, bubble = 0): string => `${id ?? at}:${bubble}`;

/** The name of one bubble in a chat, since an answer can be several. */
export const ChatSpot = { of };
