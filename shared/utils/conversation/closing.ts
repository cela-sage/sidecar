import { QuoteReactions } from "../quote/index.ts";
import { MessageTool } from "./message/tool.ts";

export interface ClosingTurn {
  role: "user" | "assistant" | "system";
  text: string;
  kind?: string;
  queued?: boolean;
  /** Done once the turn had its answer, for something a Stop hook asked, such as a name for the conversation. */
  isAfter?: true;
}

export interface Closing<T extends ClosingTurn> {
  /** Gives back the turn's answer once a stop makes it one. */
  hear: (turn: T) => T | undefined;
  /** The words the turn ends on that no message said, and a fresh start for the next turn, with the message that opens it. */
  take: (opener?: T) => T | undefined;
}

/** `over` is a turn that said all it has to say and that a Stop hook runs on. */
type Sent = "nothing" | "just" | "before" | "over";

/** What a Stop hook that blocks is called in a conversation. */
export const STOP_BLOCKED = "Hook(Stop)";

/**
 * Tells an agent's answer from a remark: its last words, unless a message it sent already said them or they only close
 * the turn. A reaction asks for no answer, so a turn it opens can close with nothing said. A Stop hook that blocks sends
 * the agent back to work, so its words go on being remarks.
 */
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
      sent = opener && QuoteReactions.isAlone(opener.text) ? "before" : "nothing";
      return takeWords();
    },
  };
};
