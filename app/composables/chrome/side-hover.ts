import { useEventListener } from "@vueuse/core";

export interface SideHoverOptions {
  el: () => HTMLElement | undefined;
  openWidth: () => number;
}

/** macOS takes the pointer from the page over a drag region and its own window buttons, so there the shell says when it left. */
export const useSideHover = ({ el, openWidth }: SideHoverOptions): void => {
  const rail = $rail();
  let isSeen = false;
  let isAsking = false;

  const isOver = ({ clientX, target }: MouseEvent): boolean => {
    const held = el();
    if (!held || !(target instanceof Element)) return false;
    if (held.contains(target)) return true;
    return rail.isHeld && !!target.closest(".ink-popover") && clientX < held.offsetWidth;
  };

  const see = (event: MouseEvent): void => {
    isSeen = isOver(event);
    rail.isOver = isSeen;
  };

  const loseSight = async (): Promise<void> => {
    isSeen = false;
    const box = el()?.getBoundingClientRect();
    if (!rail.isOver || !box || isAsking) return;
    isAsking = true;
    const { height, x, y } = box;
    await sidecarShell()
      .pointerLeaves?.({ height, width: openWidth(), x, y })
      .catch((error: unknown) => console.error("[side] the shell lost the pointer", error));
    isAsking = false;
    if (!isSeen) rail.isOver = false;
  };

  useEventListener(document, ["mouseover", "mousemove"], see, { passive: true });
  useEventListener(document.documentElement, "mouseleave", loseSight);
};
