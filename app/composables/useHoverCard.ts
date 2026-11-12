import { useEventListener, useTimeoutFn } from "@vueuse/core";
import type { Ref } from "vue";

export interface HoverCardAt {
  left: number;
  top: number;
}

export interface HoverCardOptions {
  place: (box: DOMRect) => HoverCardAt;
  lights?: () => string | undefined;
}

export interface HoverCard {
  at: Ref<HoverCardAt | undefined>;
  close: () => void;
  enter: (event: MouseEvent) => void;
  hold: () => void;
  leave: () => void;
}

const DWELL_MS = 350;
const GRACE_MS = 120;

export const useHoverCard = ({ place, lights }: HoverCardOptions): HoverCard => {
  const menu = $conversationMenu();
  const at = ref<HoverCardAt>();

  const peek = (anchor: HTMLElement): void => {
    at.value = place(anchor.getBoundingClientRect());
    const key = lights?.();
    if (key) menu.peeking = key;
  };

  const dwell = useTimeoutFn(peek, DWELL_MS, { immediate: false });
  const grace = useTimeoutFn(() => close(), GRACE_MS, { immediate: false });

  const hold = (): void => {
    dwell.stop();
    grace.stop();
  };

  const close = (): void => {
    hold();
    at.value = undefined;
    const key = lights?.();
    if (key && menu.peeking === key) menu.peeking = undefined;
  };

  const enter = ({ currentTarget }: MouseEvent): void => {
    hold();
    if (at.value || !(currentTarget instanceof HTMLElement)) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    dwell.start(currentTarget);
  };

  // The pointer gets a beat to cross from the anchor onto the card, so it does not close in the gap.
  const leave = (): void => {
    hold();
    grace.start();
  };

  onScopeDispose(close);
  useEventListener(window, "dragstart", close);

  return { at, close, enter, hold, leave };
};
