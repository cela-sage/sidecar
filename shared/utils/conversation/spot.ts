export interface SpotTurn {
  at: number;
  id?: string;
  row?: string;
}

// Claude Code gives a conversation's first message no id a rewind can name, so the transcript row it stands in names it.
const of = ({ at, id, row }: SpotTurn, bubble = 0): string => `${id ?? row ?? at}:${bubble}`;

export const ChatSpot = { of };
