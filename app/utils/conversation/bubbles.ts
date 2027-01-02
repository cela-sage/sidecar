import {
  MessagePieces,
  type MessagePiece,
  type MessagePiecesOptions,
} from "~~/shared/utils/conversation/message/pieces.ts";
import type { MessageAttachment } from "~~/shared/types/conversation/turn/message";
import type { ConversationTurn } from "./turn/parse.ts";

export interface BubblePart extends MessagePiece {
  isRich: boolean;
}

const RICH = /^\s{0,3}(?:```|~~~|[-*+] |\d+[.)] |#{1,6} |>|:{2,}|<|\[[^\]]+\]:)|^\s{4,}\S/m;

const partsOf = (text: string, options: MessagePiecesOptions = {}): BubblePart[] =>
  MessagePieces.of(text, options).map((piece) => ({
    ...piece,
    isRich: piece.kind === "attached" || (piece.kind === "words" && RICH.test(piece.text)),
  }));

const nameOf = (one: MessageAttachment): string => {
  if (one.kind === "code" || one.kind === "file") return basename(one.path);
  if (one.kind === "link") return one.title ?? one.url;
  return one.kind === "command" ? one.command : one.kind;
};

/** What a message says, for whoever quotes it or reacts to it, also when it only brings something. */
const saidIn = ({ attached = [], text }: Pick<ConversationTurn, "attached" | "text">): string =>
  text.trim() || attached.map(nameOf).join(", ");

const endCardOf = (text: string): number | undefined => {
  const pieces = MessagePieces.of(text);
  return pieces.at(-1)?.kind === "card" ? pieces.filter(({ kind }) => kind === "card").length - 1 : undefined;
};

export const Bubbles = { endCardOf, partsOf, saidIn };
