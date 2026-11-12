import { EASE_CSS, MOTION_DURATION, prefersReducedMotion } from "@cela/design/utils/motion";
import { useEventListener } from "@vueuse/core";
import type { ComponentPublicInstance, Ref } from "vue";
import { isTyping } from "~~/lib/web/page/blocks";

interface Box {
  height: number;
  left: number;
  top: number;
  width: number;
}

type TemplateRef<T> = ReturnType<typeof useTemplateRef<T>>;

export interface SheetFullscreenOptions {
  conversation: () => string | undefined;
  path: () => string | undefined;
  preview: TemplateRef<ComponentPublicInstance>;
  slot: TemplateRef<HTMLElement>;
}

export interface SheetFullscreen {
  isExpanded: Ref<boolean>;
  isGrown: Ref<boolean>;
}

// The sheet itself grows, so the frame inside it never reloads.
const GROW = { duration: MOTION_DURATION.slow, easing: EASE_CSS.drawer } satisfies KeyframeAnimationOptions;
const SHRINK = { duration: MOTION_DURATION.base, easing: EASE_CSS.drawer } satisfies KeyframeAnimationOptions;

// In viewport terms, since that is what a fixed sheet's left and top mean.
const boxOf = (el: Element): Box => {
  const { height, left, top, width } = el.getBoundingClientRect();
  return { height, left, top, width };
};

export interface FrameOptions {
  box: Box;
  depth: "lg" | "sm";
  radius: string;
}

const frameOf = ({ box: { height, left, top, width }, depth, radius }: FrameOptions): Keyframe => {
  const shadow = getComputedStyle(document.documentElement).getPropertyValue(`--shadow-${depth}`).trim();
  return {
    borderRadius: radius,
    boxShadow: shadow,
    height: `${height}px`,
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
  };
};

// Where the sheet is headed, set as either motion starts, while isExpanded holds the fixed layout until a shrink lands.
// Post flush, so a face leaving on the same switch has already cleared it.
export const useSheetFullscreen = ({ conversation, path, preview, slot }: SheetFullscreenOptions): SheetFullscreen => {
  const artifact = $artifact();
  const shown = useFaceShown();
  const isExpanded = ref(false);
  const isGrown = ref(false);
  let restRadius = "0px";
  let growth: Animation | undefined;

  const expand = async (): Promise<void> => {
    const pane = preview.value?.$el;
    if (!(pane instanceof HTMLElement) || !slot.value) return;
    const from = boxOf(slot.value);
    restRadius = getComputedStyle(pane).borderRadius;
    isExpanded.value = true;
    isGrown.value = true;
    await nextTick();
    if (prefersReducedMotion()) return;
    growth?.cancel();
    growth = pane.animate(
      [
        frameOf({ box: from, depth: "sm", radius: restRadius }),
        frameOf({ box: boxOf(pane), depth: "lg", radius: "0px" }),
      ],
      GROW,
    );
  };

  // Held on its last frame until the class comes off, or the sheet would flash full size for a frame.
  const collapse = async (): Promise<void> => {
    isGrown.value = false;
    const pane = preview.value?.$el;
    if (!(pane instanceof HTMLElement) || !slot.value || !isExpanded.value || prefersReducedMotion()) {
      isExpanded.value = false;
      return;
    }
    growth?.cancel();
    const frames = [
      frameOf({ box: boxOf(pane), depth: "lg", radius: "0px" }),
      frameOf({ box: boxOf(slot.value), depth: "sm", radius: restRadius }),
    ];
    const shrink = pane.animate(frames, { ...SHRINK, fill: "forwards" });
    growth = shrink;
    await shrink.finished.catch(() => undefined);
    if (growth !== shrink) return;
    isExpanded.value = false;
    await nextTick();
    shrink.cancel();
  };

  watch(
    () => artifact.isFull,
    (full) => {
      if (shown.value) void (full ? expand() : collapse());
    },
  );
  watch(conversation, () => {
    if (shown.value) artifact.isFull = false;
  });
  watchEffect(
    () => {
      if (shown.value) artifact.canGrow = !!(path() && conversation());
    },
    { flush: "post" },
  );
  // Read once the press is done, since the app's handler, listening after this one, claims it when Esc closes comment mode.
  const onKeyDown = (event: KeyboardEvent): void => {
    if (!shown.value) return;
    if (event.key === "Escape" && artifact.isFull)
      setTimeout(() => {
        if (!event.defaultPrevented) artifact.isFull = false;
      });
    const isPlain = !(event.metaKey || event.ctrlKey || event.altKey || event.repeat || isTyping(event.target));
    if (isPlain && event.key.toLowerCase() === "f") artifact.toggleFull();
  };
  useEventListener(window, "keydown", onKeyDown);
  onBeforeUnmount(() => {
    artifact.isFull = false;
    artifact.canGrow = false;
  });

  return { isExpanded, isGrown };
};
