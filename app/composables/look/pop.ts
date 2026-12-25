import type { Agent } from "@cela/design";
import { Motion } from "~/utils/motion";

const POP: Keyframe[] = [{ scale: "1" }, { offset: 0.35, scale: "1.18 0.9" }, { scale: "1" }];
const WAVE = 0.5;

// A whole domain changes at once, so the faces further down pop a little later and the change runs through the list.
const lateOf = (el: HTMLElement): number =>
  (Math.max(0, el.getBoundingClientRect().top) / innerHeight) * Motion.duration("slow") * WAVE;

/** A face that changes while it is on screen gives one small hop, so the eye finds who changed. */
export const useLookPop = (el: ReturnType<typeof useTemplateRef<HTMLElement>>, face: () => Agent | undefined): void => {
  watch(
    () => {
      const { color, eyes, shape, wear } = face() ?? {};
      return [color, eyes, shape, wear].join();
    },
    () => {
      if (!el.value || Motion.isReduced()) return;
      el.value.animate(POP, { delay: lateOf(el.value), duration: Motion.duration("slow"), easing: Motion.ease("out") });
    },
    { flush: "post" },
  );
};
