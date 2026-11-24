import { MOTION_DURATION, resizeX } from "@cela/design/utils/motion";

// resizeX takes its ease as text, so this is --ease-drawer in anime's spelling.
const DRAWER = "cubicBezier(0.32, 0.72, 0, 1)";

interface Shape {
  isFolded: boolean;
  isOpen: boolean;
}

export const useSidebarMotion = (el: ReturnType<typeof useTemplateRef<HTMLElement>>): void => {
  const stage = $face();
  let motion: ReturnType<typeof resizeX>;
  let was: Shape | undefined;

  watch(
    () => ({ isFolded: stage.isFolded, isOpen: stage.isOpen, width: stage.width }),
    ({ width, ...shape }) => {
      const node = el.value;
      if (!node) return;
      const isShift = !!was && (was.isOpen !== shape.isOpen || was.isFolded !== shape.isFolded);
      was = shape;
      motion?.cancel();
      if (!isShift) {
        node.style.width = `${width}px`;
        return;
      }
      motion = resizeX(node, width, { duration: MOTION_DURATION.fast, ease: DRAWER });
    },
    { flush: "post", immediate: true },
  );

  onScopeDispose(() => motion?.cancel());
};
