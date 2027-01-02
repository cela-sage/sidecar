import { useResizeObserver } from "@vueuse/core";

type Measured = ReturnType<typeof useTemplateRef<HTMLElement>>;

export interface ShellSizeOptions {
  dock: Measured;
  shell: Measured;
}

const stageTop = (): number => {
  const style = getComputedStyle(document.documentElement);
  const px = (token: string): number => Number.parseFloat(style.getPropertyValue(token)) || 0;
  return px("--gutter") * 2 + px("--island-row-h");
};

/** Keeps the window's size in `$layout` and hands back the dock's height, a frame late so the board beside it isn't measured again. */
export const useShellSize = ({ dock, shell }: ShellSizeOptions): Ref<number> => {
  const layout = $layout();
  const dockHeight = ref(0);
  let queued = 0;

  useResizeObserver(shell, ([entry]) => {
    if (!entry?.contentRect.width) return;
    layout.width = Math.round(entry.contentRect.width);
    layout.height = Math.round(entry.contentRect.height);
    layout.stageTop = stageTop();
  });

  useResizeObserver(dock, ([entry]) => {
    cancelAnimationFrame(queued);
    queued = requestAnimationFrame(() => (dockHeight.value = Math.round(entry?.contentRect.height ?? 0)));
  });
  onScopeDispose(() => cancelAnimationFrame(queued));

  return dockHeight;
};
