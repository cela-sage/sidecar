import type { ShallowRef } from "vue";

export interface DockTerminalOptions {
  host: Readonly<ShallowRef<HTMLElement | null>>; // external contract
  isShown: () => boolean;
  isReadOnly?: boolean;
}

export const useDockTerminal = (options: DockTerminalOptions): TerminalScreen => {
  const dock = $dock();
  return useTerminalScreen({
    ...options,
    canFocus: () => !dock.isQuiet,
    onFit: (size) => {
      dock.size = size;
    },
  });
};
