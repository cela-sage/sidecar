import type { IDisposable, Terminal } from "@xterm/xterm";
import type { ComputedRef, ShallowRef } from "vue";
import type { DockCommand, DockCommands } from "./commands.ts";

export interface DockBand {
  command: DockCommand;
  height: number;
  top: number;
}

export interface DockBandOptions {
  commands: DockCommands;
  stage: () => HTMLElement | undefined;
  term: ShallowRef<Terminal | undefined>;
}

export interface DockBands {
  leave: () => void;
  lit: ComputedRef<DockBand | undefined>;
  pinned: ComputedRef<DockCommand | undefined>;
  point: (event: PointerEvent) => void;
}

interface View {
  cell: number;
  isUp: boolean;
  offset: number;
  rows: number;
  top: number;
}

const BUTTON_PX = 28;
const PINNED_ROWS = 2;

/** The command under the pointer, in pixels inside `stage`, and the one whose output fills the top once its own line scrolled away. */
export const useDockBand = ({ commands, stage, term }: DockBandOptions): DockBands => {
  const follows: IDisposable[] = [];
  const view = shallowRef<View>();
  const pointed = ref<number>();

  const look = (): void => {
    const open = term.value;
    const screen = open?.element?.querySelector(".xterm-screen")?.getBoundingClientRect();
    const box = stage()?.getBoundingClientRect();
    if (!open || !screen || !box) return;
    const { baseY, viewportY } = open.buffer.active;
    view.value = {
      cell: screen.height / open.rows,
      isUp: viewportY < baseY,
      offset: screen.top - box.top,
      rows: open.rows,
      top: viewportY,
    };
  };

  // The button is taller than one row, so its command stays lit on the way there instead of passing the light to the next row.
  const isOnTheWay = (y: number): boolean => {
    if (!lit.value) return false;
    const { height, top } = lit.value;
    return Math.abs(y - top - height / 2) < Math.max(BUTTON_PX, height) / 2;
  };

  const point = ({ buttons, clientY }: PointerEvent): void => {
    const box = stage()?.getBoundingClientRect();
    if (!view.value || !box || buttons) return leave();
    const y = clientY - box.top;
    if (!isOnTheWay(y)) pointed.value = Math.floor((y - view.value.offset) / view.value.cell);
  };

  const leave = (): void => {
    pointed.value = undefined;
  };

  const lit = computed((): DockBand | undefined => {
    const { value: at } = view;
    const { value: row } = pointed;
    const command = at && typeof row === "number" && row >= 0 ? commands.at(at.top + row) : undefined;
    if (!at || !command) return undefined;
    const from = Math.max(command.from, at.top);
    const to = Math.min(command.to, at.top + at.rows);
    return { command, height: (to - from) * at.cell, top: at.offset + (from - at.top) * at.cell };
  });

  const pinned = computed((): DockCommand | undefined => {
    const command = view.value?.isUp ? commands.at(view.value.top + PINNED_ROWS) : undefined;
    return command && view.value && command.from < view.value.top ? command : undefined;
  });

  onMounted(() => {
    const open = term.value;
    if (open) follows.push(open.onRender(look), open.onResize(look));
  });

  onBeforeUnmount(() => {
    for (const one of follows) one.dispose();
  });

  return { leave, lit, pinned, point };
};
