import { useEventListener, useRafFn } from "@vueuse/core";
import { scrollerOf } from "./conversation/scroll/anchor.ts";

export interface Holding {
  find: () => Element | undefined;
  onShown?: () => void;
}

const HELD_MS = 1500;
const SHOWS_MS = 5000;

const bring = (el: Element): void => {
  const root = scrollerOf(el);
  if (!root) return;
  const [view, box] = [root.getBoundingClientRect(), el.getBoundingClientRect()];
  root.scrollTop += box.top - view.top - Math.max(0, (view.height - box.height) / 2);
};

/** Waits until what it finds is on the screen, and holds it in the middle while the page settles, until the user acts. */
export const useHeld = (): ((holding: Holding) => void) => {
  let held: Holding | undefined;
  let isShown = false;
  let until = 0;

  const show = (): void => {
    isShown = true;
    until = Date.now() + HELD_MS;
    held?.onShown?.();
  };

  const { pause, resume } = useRafFn(
    () => {
      if (Date.now() > until) return pause();
      const el = held?.find();
      if (!el?.checkVisibility()) return;
      if (!isShown) show();
      bring(el);
    },
    { immediate: false },
  );
  useEventListener(["wheel", "pointerdown", "keydown"], () => isShown && pause(), { capture: true, passive: true });

  return (holding) => {
    held = holding;
    isShown = false;
    until = Date.now() + SHOWS_MS;
    resume();
  };
};
