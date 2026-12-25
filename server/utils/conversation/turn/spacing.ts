import { Env } from "../../../../lib/env.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import type { ConversationTurn } from "./chat.ts";

export interface SpacedTurns {
  turns: ConversationTurn[];
  /** Left out while more of the same rows still wait, so a reader that comes back gets those too. */
  cursor?: string;
}

export interface SpacingOptions {
  turned: (told: SpacedTurns) => void;
  written: (turns: ConversationTurn[]) => void;
  behind: (isBehind: boolean) => void;
}

export interface Spacing extends Pick<SpacingOptions, "turned" | "written"> {
  clear: () => void;
}

interface Waiting {
  at: number;
  isMessage: boolean;
  show: () => void;
}

const isMessage = ({ attached, kind, text }: ConversationTurn): boolean =>
  kind === "answer" || (kind === "message" && (!!text || !!attached?.length));

const piecesOf = (turns: ConversationTurn[]): ConversationTurn[][] => {
  const pieces: ConversationTurn[][] = [];
  for (const turn of turns) {
    const last = pieces.at(-1);
    if (last && !isMessage(turn) && !last.some(isMessage)) last.push(turn);
    else pieces.push([turn]);
  }
  return pieces;
};

/** Shows the messages of a burst apart from each other. What came after a waiting message waits behind it, so the chat never tells of a later step first, and the agent itself waits for nothing. */
export const openSpacing = ({ behind, turned, written }: SpacingOptions): Spacing => {
  const { apartMs, trailMs } = Env.message;
  let waiting: Waiting[] = [];
  let shownAt = 0;
  let isBehind = false;
  let timer: NodeJS.Timeout | undefined;

  // The more of them wait, the closer they come, so none shows later than `trailMs` after it was sent.
  const nextAt = (): number => {
    const messages = waiting.filter((one) => one.isMessage);
    const gaps = messages.map(({ at }, place) => (at + trailMs - shownAt) / (place + 1));
    return shownAt + Math.min(apartMs, ...gaps);
  };

  const run = (): void => {
    clearTimeout(timer);
    for (let next = waiting[0]; next; next = waiting[0]) {
      const left = next.isMessage ? nextAt() - Date.now() : 0;
      if (left > 0) {
        timer = setTimeout(run, left);
        break;
      }
      if (next.isMessage) shownAt = Date.now();
      waiting.shift();
      next.show();
    }
    if (isBehind === !!waiting.length) return;
    isBehind = !isBehind;
    behind(isBehind);
  };

  const add = (one: Omit<Waiting, "at">): void => {
    waiting.push({ ...one, at: Date.now() });
    run();
  };

  return {
    clear: () => {
      waiting = [];
      run();
    },
    turned: ({ cursor, turns }) => {
      const pieces = piecesOf(turns);
      for (const [place, piece] of pieces.entries()) {
        const last = place === pieces.length - 1 ? cursor : undefined;
        add({ isMessage: piece.some(isMessage), show: () => turned({ turns: piece, ...filled({ cursor: last }) }) });
      }
    },
    written: (turns) => add({ isMessage: false, show: () => written(turns) }),
  };
};
