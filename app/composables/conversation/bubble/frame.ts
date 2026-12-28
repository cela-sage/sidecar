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

export interface FramePlace {
  above: boolean;
  arriving: boolean;
  at?: number;
  below: boolean;
}

export const useChatFrame = (): ComputedRef<ChatFrame> | undefined => inject(KEY, undefined);

/** Where a part that is a bubble by itself stands among the others, and nothing outside a chat. */
export const useFramePlace = (): ComputedRef<FramePlace | undefined> => {
  const frame = useChatFrame();
  return computed(() => {
    if (!frame) return undefined;
    const { above, below, bubble } = frame.value;
    return { above, arriving: bubble.arriving, below, ...filled({ at: bubble.at }) };
  });
};
