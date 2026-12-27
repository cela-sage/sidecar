import type { ComputedRef, InjectionKey } from "vue";
import type { ReactionItem } from "@cela/design";
import type { BubbleTick } from "~/components/conversation/bubble/index.vue";
import type { ChatBubble } from "./spots.ts";

export interface ChatFrame {
  above: boolean;
  below: boolean;
  bubble: {
    arriving: boolean;
    at?: number;
    marked: boolean;
    reactions: ReactionItem[];
    tip: string;
  };
  copies?: string;
  said: ChatBubble;
  tick: BubbleTick;
}

const KEY: InjectionKey<ComputedRef<ChatFrame>> = Symbol("chat-frame");

export const provideChatFrame = (frame: ComputedRef<ChatFrame>): void => provide(KEY, frame);

export const useChatFrame = (): ComputedRef<ChatFrame> | undefined => inject(KEY, undefined);
