import type { IDisposable, Terminal } from "@xterm/xterm";
import type { ShallowRef } from "vue";

export interface DockCursor {
  column: number;
  height: number;
  left: number;
  top: number;
  width: number;
}

export interface DockCursorOptions {
  stage: () => HTMLElement | undefined;
  term: () => Terminal | undefined;
}

/** Where the terminal's cursor stands inside `stage`, in pixels, so what is laid there sits on the terminal's own cells. */
export const useDockCursor = ({ stage, term }: DockCursorOptions): Readonly<ShallowRef<DockCursor | undefined>> => {
  const cursor = shallowRef<DockCursor>();
  const follows: IDisposable[] = [];

  const place = (): void => {
    const open = term();
    const screen = open?.element?.querySelector(".xterm-screen")?.getBoundingClientRect();
    const box = stage()?.getBoundingClientRect();
    if (!open || !screen || !box) return;
    const { baseY, cursorX, cursorY, viewportY } = open.buffer.active;
    const height = screen.height / open.rows;
    cursor.value = {
      column: (screen.width / open.cols) * cursorX,
      height,
      left: screen.left - box.left,
      top: screen.top - box.top + height * (baseY + cursorY - viewportY),
      width: screen.width,
    };
  };

  onMounted(() => {
    const open = term();
    if (!open) return;
    open.scrollToBottom();
    place();
    follows.push(open.onRender(place), open.onResize(place));
  });

  onBeforeUnmount(() => {
    for (const one of follows) one.dispose();
  });

  return cursor;
};
