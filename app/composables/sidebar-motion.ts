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
      const isShift = !!was && (was.isOpen !== shape.isOpen || was.isFolded !== shape.isFolded);
      was = shape;
      const node = el.value;
      if (!node) return;
      motion?.cancel();
      if (!isShift) {
        node.style.width = `${width}px`;
        return;
      }
      motion = Motion.resizeX(node, { width });
    },
    { flush: "post", immediate: true },
  );

  onMounted(() => {
    if (el.value) el.value.style.width = `${stage.width}px`;
  });
  onScopeDispose(() => motion?.cancel());
};
