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
const grow = (): KeyframeAnimationOptions => ({ duration: Motion.duration("slow"), easing: Motion.ease("out") });
const shrink = (): KeyframeAnimationOptions => ({ duration: Motion.duration("base"), easing: Motion.ease("out") });

// In viewport terms, since that is what a fixed sheet's left and top mean.
const boxOf = (el: Element): Box => {
  const { height, left, top, width } = el.getBoundingClientRect();
  return { height, left, top, width };
};

export interface FrameOptions {
  box: Box;
  depth: "float" | "rest";
  radius: string;
}

const frameOf = ({ box: { height, left, top, width }, depth, radius }: FrameOptions): Keyframe => {
  return {
    borderRadius: radius,
    boxShadow: depth === "float" ? "var(--shadow-float)" : "none",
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
    if (Motion.isReduced()) return;
    growth?.cancel();
    growth = pane.animate(
      [
        frameOf({ box: from, depth: "rest", radius: restRadius }),
        frameOf({ box: boxOf(pane), depth: "float", radius: "0px" }),
      ],
      grow(),
    );
  };

  // Held on its last frame until the class comes off, or the sheet would flash full size for a frame.
  const collapse = async (): Promise<void> => {
    isGrown.value = false;
    const pane = preview.value?.$el;
    if (!(pane instanceof HTMLElement) || !slot.value || !isExpanded.value || Motion.isReduced()) {
      isExpanded.value = false;
      return;
    }
    growth?.cancel();
    const frames = [
      frameOf({ box: boxOf(pane), depth: "float", radius: "0px" }),
      frameOf({ box: boxOf(slot.value), depth: "rest", radius: restRadius }),
    ];
    const shrinking = pane.animate(frames, { ...shrink(), fill: "forwards" });
    growth = shrinking;
    await shrinking.finished.catch(() => undefined);
    if (growth !== shrinking) return;
    isExpanded.value = false;
    await nextTick();
    shrinking.cancel();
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
