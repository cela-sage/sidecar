import { EASE_CSS, MOTION_DURATION, prefersReducedMotion } from "@cela/design/utils/motion";
import { useElementHover, useEventListener, useFocusWithin } from "@vueuse/core";
import type { ComponentPublicInstance, ComputedRef, Ref } from "vue";
import { isTyping } from "~~/lib/web/page/blocks";
import { TOP_EDGE } from "~~/lib/web/page/protocol";

type Box = { height: number; left: number; top: number; width: number };
type TemplateRef<T> = ReturnType<typeof useTemplateRef<T>>;

export interface SheetFullscreenOptions {
  conversation: () => string | undefined;
  head: TemplateRef<HTMLElement>;
  path: () => string | undefined;
  preview: TemplateRef<ComponentPublicInstance>;
  read: TemplateRef<HTMLElement>;
  slot: TemplateRef<HTMLElement>;
}

export interface SheetFullscreen {
  isExpanded: Ref<boolean>;
  isGrown: Ref<boolean>;
  isTucked: ComputedRef<boolean>;
}

// The sheet itself grows, so the frame inside it never reloads.
const GROW = { duration: MOTION_DURATION.slow, easing: EASE_CSS.drawer } satisfies KeyframeAnimationOptions;
const SHRINK = { duration: MOTION_DURATION.base, easing: EASE_CSS.drawer } satisfies KeyframeAnimationOptions;
const PEEK_MS = 1200;

// In viewport terms, since that is what a fixed sheet's left and top mean.
function boxOf(el: Element): Box {
  const { height, left, top, width } = el.getBoundingClientRect();
  return { height, left, top, width };
}

function frameOf({ height, left, top, width }: Box, radius: string, depth: "lg" | "sm"): Keyframe {
  const shadow = getComputedStyle(document.documentElement).getPropertyValue(`--shadow-${depth}`).trim();
  return {
    borderRadius: radius,
    boxShadow: shadow,
    height: `${height}px`,
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
  };
}

function offsetIn(pane: HTMLElement, el: HTMLElement): number {
  return el.getBoundingClientRect().top - pane.getBoundingClientRect().top + el.clientTop;
}

const padOf = (el: HTMLElement): number => Number.parseFloat(getComputedStyle(el).paddingTop);

export function useSheetFullscreen({
  conversation,
  head,
  path,
  preview,
  read,
  slot,
}: SheetFullscreenOptions): SheetFullscreen {
  const artifact = $artifact();
  const find = $find();
  const shown = useFaceShown();
  const isExpanded = ref(false);
  // Where the sheet is headed, set as either motion starts, while isExpanded holds the fixed layout until a shrink lands.
  const isGrown = ref(false);
  const isOverHead = useElementHover(head);
  const { focused: isFocusedIn } = useFocusWithin(head);
  const isPeeking = ref(false);
  // The bar stays while anything in it is in use, or a field would slide away under the caret.
  const isTucked = computed(
    () => isGrown.value && !isPeeking.value && !isFocusedIn.value && !artifact.isListed && !find.isOpen,
  );
  let tuck: ReturnType<typeof setTimeout> | undefined;

  function peek(linger: number = MOTION_DURATION.slow): void {
    isPeeking.value = true;
    clearTimeout(tuck);
    tuck = setTimeout(() => (isPeeking.value = isOverHead.value || artifact.isNearTop), linger);
  }

  useEventListener(window, "pointermove", (event: PointerEvent) => {
    if (isGrown.value) artifact.isNearTop = event.clientY < TOP_EDGE;
  });

  watch([isOverHead, () => artifact.isNearTop], ([over, near]) => {
    if (over || near) {
      clearTimeout(tuck);
      isPeeking.value = true;
    } else if (isPeeking.value) peek();
  });
  // Where the reading starts at rest, which the grown sheet eases its padding from so the words never jump.
  let rest = { offset: 0, radius: "0px" };
  let growth: Animation | undefined;

  async function expand(): Promise<void> {
    const pane = preview.value?.$el;
    if (!(pane instanceof HTMLElement) || !slot.value) return;
    const from = boxOf(slot.value);
    rest = {
      offset: read.value ? offsetIn(pane, read.value) + padOf(read.value) : 0,
      radius: getComputedStyle(pane).borderRadius,
    };
    isExpanded.value = true;
    isGrown.value = true;
    peek(PEEK_MS);
    await nextTick();
    if (prefersReducedMotion()) return;
    growth?.cancel();
    growth = pane.animate([frameOf(from, rest.radius, "sm"), frameOf(boxOf(pane), "0px", "lg")], GROW);
    if (!read.value) return;
    const settled = padOf(read.value);
    const start = Math.max(0, rest.offset - offsetIn(pane, read.value));
    read.value.animate([{ paddingTop: `${start}px` }, { paddingTop: `${settled}px` }], GROW);
  }

  async function collapse(): Promise<void> {
    isGrown.value = false;
    artifact.isNearTop = false;
    const pane = preview.value?.$el;
    if (!(pane instanceof HTMLElement) || !slot.value || !isExpanded.value || prefersReducedMotion()) {
      isExpanded.value = false;
      return;
    }
    growth?.cancel();
    // Held on its last frame until the class comes off, or the sheet would flash full size for a frame.
    const shrink = pane.animate([frameOf(boxOf(pane), "0px", "lg"), frameOf(boxOf(slot.value), rest.radius, "sm")], {
      ...SHRINK,
      fill: "forwards",
    });
    const settle = read.value?.animate(
      [
        { paddingTop: `${padOf(read.value)}px` },
        { paddingTop: `${Math.max(0, rest.offset - offsetIn(pane, read.value))}px` },
      ],
      { ...SHRINK, fill: "forwards" },
    );
    growth = shrink;
    await shrink.finished.catch(() => undefined);
    if (growth !== shrink) return;
    isExpanded.value = false;
    await nextTick();
    shrink.cancel();
    settle?.cancel();
  }

  watch(
    () => artifact.isFull,
    (full) => {
      if (shown.value) void (full ? expand() : collapse());
    },
  );
  watch(conversation, () => {
    if (shown.value) artifact.isFull = false;
  });
  // Post flush, so a face leaving on the same switch has already cleared it.
  watchEffect(
    () => {
      if (shown.value) artifact.canGrow = !!(path() && conversation());
    },
    { flush: "post" },
  );
  useEventListener(window, "keydown", (event: KeyboardEvent) => {
    if (!shown.value) return;
    // Read once the press is done, since the app's handler, listening after this one, claims it when Esc closes comment mode.
    if (event.key === "Escape" && artifact.isFull)
      setTimeout(() => {
        if (!event.defaultPrevented) artifact.isFull = false;
      });
    const isPlain = !(event.metaKey || event.ctrlKey || event.altKey || event.repeat || isTyping(event.target));
    if (isPlain && event.key.toLowerCase() === "f") artifact.toggleFull();
  });
  onBeforeUnmount(() => {
    clearTimeout(tuck);
    artifact.isFull = false;
    artifact.canGrow = false;
  });

  return { isExpanded, isGrown, isTucked };
}
