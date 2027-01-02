import { filled } from "../../../shared/utils/filled.ts";
import type { ConversationBlock, SaidAnswers } from "./blocks.ts";

export interface BareWords {
  answers?: SaidAnswers;
  id: string;
  isMine?: boolean;
  text: string;
}

export const bareOf = ({ answers, id, isMine = false, text }: BareWords): ConversationBlock => {
  const turn = { at: 0, row: id, text };
  if (isMine)
    return {
      images: [],
      isBare: true,
      key: id,
      kind: "you",
      media: { pages: [], paths: [] },
      text,
      turn: { ...turn, role: "user" },
    };
  return {
    isBare: true,
    key: id,
    kind: "said",
    turn: { ...turn, kind: "answer", role: "assistant" },
    ...filled({ answers }),
  };
};
