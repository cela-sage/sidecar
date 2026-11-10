import { useEventListener } from "@vueuse/core";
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
  let timer: ReturnType<typeof setTimeout> | undefined;

  const peek = (anchor: HTMLElement): void => {
    at.value = place(anchor.getBoundingClientRect());
    const key = lights?.();
    if (key) menu.peeking = key;
  };

  const close = (): void => {
    clearTimeout(timer);
    at.value = undefined;
    const key = lights?.();
    if (key && menu.peeking === key) menu.peeking = undefined;
  };

  const enter = ({ currentTarget }: MouseEvent): void => {
    clearTimeout(timer);
    if (at.value || !(currentTarget instanceof HTMLElement)) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    timer = setTimeout(() => peek(currentTarget), DWELL_MS);
  };

  const hold = (): void => clearTimeout(timer);

  // The pointer gets a beat to cross from the anchor onto the card, so it does not close in the gap.
  const leave = (): void => {
    clearTimeout(timer);
    timer = setTimeout(close, GRACE_MS);
  };

  onScopeDispose(close);
  useEventListener(window, "dragstart", close);

  return { at, close, enter, hold, leave };
};
