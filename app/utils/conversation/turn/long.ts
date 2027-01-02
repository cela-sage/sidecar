import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { MessageRoom } from "~~/shared/utils/conversation/message/room";

export interface LongTexts {
  hold: (turn: ConversationTurn) => boolean;
  take: (ref: string) => ConversationTurn | undefined;
  rest: () => ConversationTurn[];
}

/** Sidecar sends a long message back a moment after it is written, so it shows only once its call went through. */
export const createLongTexts = (): LongTexts => {
  const held = new Map<string, ConversationTurn>();

  const hold = (turn: ConversationTurn): boolean => {
    const { begunAt, kind, ref, text } = turn;
    if (kind !== "message" || !ref || !begunAt || !MessageRoom.mayComeBack(text)) return false;
    held.set(ref, turn);
    return true;
  };

  const take = (ref: string): ConversationTurn | undefined => {
    const turn = held.get(ref);
    held.delete(ref);
    return turn;
  };

  const rest = (): ConversationTurn[] => {
    const turns = [...held.values()];
    held.clear();
    return turns;
  };

  return { hold, rest, take };
};
