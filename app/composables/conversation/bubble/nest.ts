import type { InjectionKey, TemplateRef } from "vue";
import type { BubbleTick } from "~/components/conversation/bubble/index.vue";

export interface AfterBubble {
  place: TemplateRef<HTMLElement>;
  tick: Readonly<Ref<BubbleTick>>;
}

const INSIDE: InjectionKey<boolean> = Symbol("inside-bubble");
const AFTER: InjectionKey<AfterBubble> = Symbol("after-bubble");

/** One message is one bubble, so a bubble drawn inside another is only a part of it. */
export const useBubbleNest = (): boolean => {
  const isInside = inject(INSIDE, false);
  provide(INSIDE, true);
  return isInside;
};

export const provideAfterBubble = (after: AfterBubble): void => provide(AFTER, after);

/** Where what follows a message stands, such as the answer pressed on it, and nothing outside a chat. */
export const useAfterBubble = (): AfterBubble | undefined => inject(AFTER, undefined);

export const leaveBubble = (): void => provide(INSIDE, false);
