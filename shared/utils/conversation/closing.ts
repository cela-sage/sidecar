import { QuoteReactions } from "../quote/index.ts";
import { MessageTool } from "./message/tool.ts";

export interface ClosingTurn {
  role: "user" | "assistant" | "system";
  text: string;
  kind?: string;
  queued?: boolean;
  via?: string;
  isAfter?: true;
}

export interface Closing<T extends ClosingTurn> {
  hear: (turn: T) => T | undefined;
  take: (opener?: T) => T | undefined;
}

type Sent = "nothing" | "just" | "before" | "over";

export const STOP_BLOCKED = "Hook(Stop)";

// A reaction and another agent's message can end on the closing word alone, which is then no answer to draw.
const owesNothing = ({ text, via }: ClosingTurn): boolean => via === "channel" || QuoteReactions.isAlone(text);

export const createClosing = <T extends ClosingTurn>(): Closing<T> => {
  let words: T | undefined;
  let sent: Sent = "nothing";
  let isBlocked = false;

  const takeWords = (): T | undefined => {
    const last = words;
    words = undefined;
    return last;
  };

  const stop = (): T | undefined => {
    const goesOn = isBlocked || (sent === "nothing" && !words);
    isBlocked = false;
    if (goesOn) return undefined;
    sent = "over";
    return takeWords();
  };

  const narrate = (turn: T): void => {
    const isClosed = sent === "before" && turn.text.trim() === MessageTool.DONE;
    if ((sent === "nothing" || sent === "before") && !isClosed) words = turn;
  };

  return {
    hear: (turn) => {
      if (turn.kind === "stop") return stop();
      if (turn.kind === "note" && turn.text === STOP_BLOCKED) isBlocked = true;
      if (sent === "over" && turn.role === "assistant" && turn.kind !== "message") turn.isAfter = true;
      if (turn.kind === "message") {
        words = undefined;
        sent = "just";
      } else if (turn.kind === "narration") narrate(turn);
      else if (sent !== "nothing" && (turn.kind === "acting" || (turn.role === "user" && !turn.queued))) {
        words = undefined;
        if (sent === "just" || turn.role === "user") sent = "before";
      }
      return undefined;
    },
    take: (opener) => {
      isBlocked = false;
      sent = opener && owesNothing(opener) ? "before" : "nothing";
      return takeWords();
    },
  };
};
