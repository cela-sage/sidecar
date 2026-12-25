import { MessageTool } from "./message/tool.ts";

export interface ClosingTurn {
  role: "user" | "assistant" | "system";
  text: string;
  kind?: string;
  queued?: boolean;
}

export interface Closing<T extends ClosingTurn> {
  hear: (turn: T) => void;
  /** The words the turn ends on that no message said, and a fresh start for the next turn. */
  take: () => T | undefined;
}

/** `over` is a turn that ended on a message and that a Stop hook runs on, such as for the title it asks for. */
type Sent = "nothing" | "just" | "before" | "over";

/** Tells an agent's answer from a remark: its last words, unless a message it sent already said them or they only close the turn. */
export const createClosing = <T extends ClosingTurn>(): Closing<T> => {
  let words: T | undefined;
  let sent: Sent = "nothing";
  return {
    hear: (turn) => {
      if (turn.kind === "message") {
        words = undefined;
        sent = "just";
      } else if (turn.kind === "narration") {
        const isClosed = sent === "before" && turn.text.trim() === MessageTool.DONE;
        if ((sent === "nothing" || sent === "before") && !isClosed) words = turn;
      } else if (turn.kind === "stop") {
        if (sent === "just") sent = "over";
      } else if (sent !== "nothing" && (turn.kind === "acting" || (turn.role === "user" && !turn.queued))) {
        words = undefined;
        if (sent === "just" || turn.role === "user") sent = "before";
      }
    },
    take: () => {
      const last = words;
      words = undefined;
      sent = "nothing";
      return last;
    },
  };
};
