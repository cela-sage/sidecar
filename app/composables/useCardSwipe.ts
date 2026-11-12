import { useEventListener } from "@vueuse/core";
import type { Ref } from "vue";
import type { Sample } from "~/utils/notice-geometry";

type Target = ReturnType<typeof useTemplateRef<HTMLElement>>;

const LEAVE_MS = 160;
const FALLBACK_WIDTH = 380;

interface Swipe {
  isOn: () => boolean;
  onDrag: () => void;
  onDismiss: () => void;
}

type Axis = "x" | "y";

interface Press {
  x: number;
  y: number;
  id: number;
  axis?: Axis;
}

interface Gesture {
  x: number;
  y: number;
  last: number;
  axis?: Axis;
  end?: ReturnType<typeof setTimeout>;
}

export interface CardSwipe {
  isHeld: Ref<boolean>;
  isLeaving: Ref<boolean>;
  isSwipe: () => boolean;
  offset: Ref<number>;
}

export const useCardSwipe = (card: Target, { isOn, onDrag, onDismiss }: Swipe): CardSwipe => {
  const { SWIPE } = NoticeGeometry;
  const offset = ref(0);
  const isHeld = ref(false);
  const isLeaving = ref(false);
  let didSwipe = false;
  let samples: Sample[] = [];
  let leaving: ReturnType<typeof setTimeout> | undefined;
  let origin: Press | undefined;
  let wheel: Gesture | undefined;

  const widthOf = (): number => card.value?.offsetWidth ?? FALLBACK_WIDTH;

  const begin = (): void => {
    isHeld.value = true;
    didSwipe = true;
    samples = [];
  };

  const follow = (x: number, at: number): void => {
    offset.value = NoticeGeometry.pulled(x);
    samples.push({ at, x: offset.value });
  };

  const release = (): void => {
    isHeld.value = false;
    const gone = NoticeGeometry.isSwiped({ offset: offset.value, width: widthOf(), velocity: NoticeGeometry.velocityOf(samples) });
    samples = [];
    setTimeout(() => (didSwipe = false));
    if (!gone) {
      offset.value = 0;
      return;
    }
    isLeaving.value = true;
    offset.value = widthOf() + 40;
    leaving = setTimeout(onDismiss, LEAVE_MS);
  };

  const isControl = (event: Event): boolean => event.target instanceof Element && !!event.target.closest(NoticeGeometry.CONTROL);

  const down = (event: PointerEvent): void => {
    if (!isOn() || isLeaving.value || event.button !== 0 || isControl(event)) return;
    origin = { x: event.clientX, y: event.clientY, id: event.pointerId };
  };

  const move = (event: PointerEvent): void => {
    if (!origin || event.pointerId !== origin.id) return;
    const [dx, dy] = [event.clientX - origin.x, event.clientY - origin.y];
    if (!origin.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE.lock) return;
      origin.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (origin.axis === "x") {
        card.value?.setPointerCapture(origin.id);
        begin();
        onDrag();
      }
    }
    if (origin.axis === "x") follow(dx, event.timeStamp);
  };

  const up = (event: PointerEvent): void => {
    if (!origin || event.pointerId !== origin.id) return;
    const swiping = origin.axis === "x";
    origin = undefined;
    if (swiping) release();
  };

  const endWheel = (): void => {
    const swiping = wheel?.axis === "x";
    wheel = undefined;
    if (swiping) release();
  };

  // A long frame queues wheel events behind the timer, and input runs before the next frame's callbacks, so silence is judged there.
  const quiet = (gesture: Gesture): void => {
    requestAnimationFrame(() => {
      if (wheel !== gesture) return;
      const wait = SWIPE.endMs - (performance.now() - gesture.last);
      if (wait > 0) gesture.end = setTimeout(() => quiet(gesture), wait);
      else endWheel();
    });
  };

  const turn = (event: WheelEvent): void => {
    if (!isOn() || isLeaving.value || event.ctrlKey || event.deltaMode !== 0) return;
    const gesture = (wheel ??= { x: 0, y: 0, last: 0 });
    gesture.last = performance.now();
    clearTimeout(gesture.end);
    gesture.end = setTimeout(() => quiet(gesture), SWIPE.endMs);
    gesture.x -= event.deltaX;
    gesture.y += event.deltaY;
    if (!gesture.axis && Math.max(Math.abs(gesture.x), Math.abs(gesture.y)) >= SWIPE.lock) {
      gesture.axis = Math.abs(gesture.x) > Math.abs(gesture.y) ? "x" : "y";
      if (gesture.axis === "x") begin();
    }
    if (gesture.axis === "y") return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) event.preventDefault();
    if (gesture.axis === "x") follow(gesture.x, event.timeStamp);
  };

  useEventListener(card, "pointerdown", down);
  useEventListener(window, "pointermove", move);
  useEventListener(window, "pointerup", up);
  useEventListener(window, "pointercancel", up);
  useEventListener(card, "wheel", turn, { passive: false });
  onBeforeUnmount(() => {
    clearTimeout(leaving);
    clearTimeout(wheel?.end);
  });

  return { isHeld, isLeaving, isSwipe: (): boolean => didSwipe, offset };
};
