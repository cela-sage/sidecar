export interface CanvasDragOptions {
  end?: () => void;
  event: PointerEvent;
  move: (dx: number, dy: number) => void;
}

const track = ({ end, event, move }: CanvasDragOptions): void => {
  const handle = event.currentTarget;
  if (event.button !== 0 || !(handle instanceof HTMLElement)) return;
  event.preventDefault();
  handle.setPointerCapture(event.pointerId);
  const from = { x: event.clientX, y: event.clientY };
  const onMove = (next: PointerEvent): void => move(next.clientX - from.x, next.clientY - from.y);
  const onUp = (): void => {
    handle.removeEventListener("pointermove", onMove);
    handle.removeEventListener("pointerup", onUp);
    handle.removeEventListener("pointercancel", onUp);
    end?.();
  };
  handle.addEventListener("pointermove", onMove);
  handle.addEventListener("pointerup", onUp);
  handle.addEventListener("pointercancel", onUp);
};

export const CanvasDrag = { track };
