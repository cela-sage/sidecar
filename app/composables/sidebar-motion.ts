interface Shape {
  isFolded: boolean;
  isOpen: boolean;
}

export const useSidebarMotion = (el: ReturnType<typeof useTemplateRef<HTMLElement>>): void => {
  const stage = $face();
  let motion: Animation | undefined;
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
      motion = Motion.resizeX(node, { duration: Motion.duration("quick"), width });
    },
    { flush: "post", immediate: true },
  );

  onScopeDispose(() => motion?.cancel());
};
