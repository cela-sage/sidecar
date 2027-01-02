type Column = ReturnType<typeof useTemplateRef<HTMLElement>>;

const middleOf = (el?: HTMLElement): number | undefined => {
  const { left, width } = el?.getBoundingClientRect() ?? { left: 0, width: 0 };
  return width ? left + width / 2 : undefined;
};

/** The chat moves over to make room for the code, and back, from where the user was reading it. */
export const useChatSlide = (column: Column): void => {
  const { chat } = $code();
  watch(
    () => chat.isShown,
    async () => {
      const was = middleOf(column.value ?? undefined);
      await nextTick();
      const now = middleOf(column.value ?? undefined);
      if (column.value && was && now) Motion.slideX(column.value, was - now);
    },
  );
};
