import { useEventListener, useTimeoutFn, useWindowSize } from "@vueuse/core";
import type { Pointer, Wake } from "~/utils/notice-geometry";

const DWELL_MS = 150;

// A resting cursor sends no move, so the stack coming out or the edge showing reads where it already is.
export const useNoticeZone = (): void => {
  const stack = $noticeStack();
  const win = useWindowSize();
  const dwell = useTimeoutFn(
    (to: Wake) => {
      stack.zone = to;
    },
    DWELL_MS,
    { immediate: false },
  );
  let waking: Wake | undefined;
  let last: { point: Pointer; isControl: boolean } | undefined;

  const viewport = (): { width: number; height: number } => ({ width: win.width.value, height: win.height.value });

  const isInBox = (point: Pointer): boolean =>
    NoticeGeometry.isInStack({ pointer: point, viewport: viewport(), height: stack.layout.height });

  const settle = (): void => {
    dwell.stop();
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
    dwell.start(to);
  };

  const aim = (): void => {
    if (!last || last.isControl || stack.isScrimmed || !stack.cards.length) return wake(undefined);
    wake(
      NoticeGeometry.wakeAt({
        point: last.point,
        win: viewport(),
        sight: stack.sight,
        stackHeight: stack.layout.height,
      }),
    );
  };

  const onMove = (event: PointerEvent): void => {
    const point = { x: event.clientX, y: event.clientY };
    last = { point, isControl: event.target instanceof Element && !!event.target.closest(NoticeGeometry.CONTROL) };
    if (stack.sight === "out") {
      settle();
      stack.hovered = isInBox(point);
      if (!stack.hovered && stack.zone === "whole") stack.zone = undefined;
      return;
    }
    stack.hovered = false;
    aim();
  };

  const onLeave = (): void => {
    last = undefined;
    settle();
    stack.hovered = false;
    stack.zone = undefined;
  };

  const onDown = (event: PointerEvent): void => {
    if (event.target instanceof Element && event.target.closest("[role=dialog]")) return;
    if (stack.replying && !(event.target instanceof Element && event.target.closest("[data-region=notice-reply]")))
      stack.closeReply();
    const isControl = event.target instanceof Element && !!event.target.closest(NoticeGeometry.CONTROL);
    stack.press({ isInside: stack.sight === "out" && isInBox({ x: event.clientX, y: event.clientY }), isControl });
  };

  watch(
    () => [stack.sight, stack.layout.height] as const,
    () => {
      stack.hovered = stack.sight === "out" && !!last && isInBox(last.point);
      if (stack.sight === "edge") aim();
    },
  );

  const onFocus = (): void => {
    setTimeout(() => {
      const field = document.activeElement;
      stack.isTyping = !!field?.matches("input, textarea") && !!field.closest("[data-region=notice-stack]");
    });
  };

  useEventListener(document, "focusin", onFocus);
  useEventListener(document, "focusout", onFocus);
  useEventListener(window, "pointermove", onMove, { passive: true });
  useEventListener(window, "pointerdown", onDown, { capture: true, passive: true });
  useEventListener(document.documentElement, "mouseleave", onLeave);
};
