import { useEventListener, useWindowSize } from "@vueuse/core";
import type { Pointer, Wake } from "~/utils/notice-geometry";

const DWELL_MS = 150;
const MARGIN = 16;

export const useNoticeZone = (): void => {
  const stack = $noticeStack();
  const win = useWindowSize();
  let dwell: ReturnType<typeof setTimeout> | undefined;
  let waking: Wake | undefined;

  const viewport = (): { width: number; height: number } => ({ width: win.width.value, height: win.height.value });

  const isInBox = (point: Pointer): boolean => {
    const height = stack.isListed ? win.height.value - NoticeGeometry.TOP - MARGIN : stack.layout.height;
    return NoticeGeometry.isInStack(point, viewport(), height);
  };

  const settle = (): void => {
    clearTimeout(dwell);
    waking = undefined;
  };

  const wake = (to: Wake | undefined): void => {
    if (to === waking) return;
    settle();
    if (!to) {
      stack.zone = undefined;
      return;
    }
    waking = to;
    dwell = setTimeout(() => (stack.zone = to), DWELL_MS);
  };

  const onMove = (event: PointerEvent): void => {
    const point = { x: event.clientX, y: event.clientY };
    if (stack.sight === "out") {
      settle();
      stack.hovered = isInBox(point);
      if (!stack.hovered && stack.zone === "whole") stack.zone = undefined;
      return;
    }
    stack.hovered = false;
    const isControl = event.target instanceof Element && !!event.target.closest(NoticeGeometry.CONTROL);
    if (isControl || stack.isScrimmed || !stack.cards.length) return wake(undefined);
    wake(NoticeGeometry.wakeAt({ point, win: viewport(), sight: stack.sight, stackHeight: stack.layout.height }));
  };

  const onLeave = (): void => {
    settle();
    stack.hovered = false;
    stack.zone = undefined;
  };

  const onDown = (event: PointerEvent): void => {
    if (event.target instanceof Element && event.target.closest("[role=dialog]")) return;
    const isControl = event.target instanceof Element && !!event.target.closest(NoticeGeometry.CONTROL);
    stack.press({ isInside: stack.sight === "out" && isInBox({ x: event.clientX, y: event.clientY }), isControl });
  };

  useEventListener(window, "pointermove", onMove, { passive: true });
  useEventListener(window, "pointerdown", onDown, { capture: true, passive: true });
  useEventListener(document.documentElement, "mouseleave", onLeave);
};
