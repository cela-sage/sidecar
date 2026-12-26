import { filled } from "../../../shared/utils/filled.ts";
import type { ConversationBlock, SaidAnswers } from "./blocks.ts";

export interface BareWords {
  answers?: SaidAnswers;
  id: string;
  /** When they were said, where a time over them helps. */
  at?: number;
  isMine?: boolean;
  text: string;
}

/** Words with no message behind them, as a chat draws them. */
export const bareOf = ({ answers, at = 0, id, isMine = false, text }: BareWords): ConversationBlock => {
  const turn = { at, row: id, text };
  if (isMine) return { images: [], isBare: true, key: id, kind: "you", text, turn: { ...turn, role: "user" } };
  return {
    isBare: true,
    key: id,
    kind: "said",
    turn: { ...turn, kind: "answer", role: "assistant" },
    ...filled({ answers }),
  };
};
