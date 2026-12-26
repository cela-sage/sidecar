import { clamp } from "es-toolkit";
import { Env } from "../../../../lib/env.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import type { ConversationTurn } from "./chat.ts";

// The cursor is left out while more of the same rows still wait, so a reader that comes back gets those too.
export interface SpacedTurns {
  turns: ConversationTurn[];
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
  message?: ConversationTurn;
  isYours?: boolean;
  show: () => void;
}

interface Shown {
  shownAt: number;
  shownMs: number;
  waiting: Waiting[];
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

const isYours = ({ role, via }: ConversationTurn): boolean => role === "user" && via !== "channel";

const readingMs = ({ attached, text }: ConversationTurn): number => {
  const { apartMs, longestMs, perCharacterMs } = Env.message;
  return attached?.length ? longestMs : clamp(text.length * perCharacterMs, apartMs, longestMs);
};

// The more messages wait, the closer they come, so none shows later than `trailMs` after it was sent.
const nextAt = ({ shownAt, shownMs, waiting }: Shown): number => {
  const { trailMs } = Env.message;
  let room = shownMs;
  let share = 1;
  for (const { at, message } of waiting) {
    if (!message) continue;
    share = Math.min(share, (at + trailMs - shownAt) / room);
    room += readingMs(message);
  }
  return shownAt + shownMs * share;
};

/** What came after a waiting message waits behind it, so the chat never tells of a later step first. */
export const openSpacing = ({ behind, turned, written }: SpacingOptions): Spacing => {
  let waiting: Waiting[] = [];
  let shownAt = 0;
  let shownMs = 0;
  let isBehind = false;
  let timer: NodeJS.Timeout | undefined;

  const run = (): void => {
    clearTimeout(timer);
    const isAnswered = waiting.some((one) => one.isYours);
    for (let next = waiting[0]; next; next = waiting[0]) {
      const left = next.message && !isAnswered ? nextAt({ shownAt, shownMs, waiting }) - Date.now() : 0;
      if (left > 0) {
        timer = setTimeout(run, left);
        break;
      }
      if (next.isYours) shownMs = 0;
      if (next.message) {
        shownAt = Date.now();
        shownMs = readingMs(next.message);
      }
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
        add({
          isYours: piece.some(isYours),
          message: piece.find(isMessage),
          show: () => turned({ turns: piece, ...filled({ cursor: last }) }),
        });
      }
    },
    written: (turns) => add({ show: () => written(turns) }),
  };
};
