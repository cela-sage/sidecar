/** What covers the window takes the keyboard away, so it goes back to where it was on return, or to the prompt where that is gone, unless something else asked for it. */
export const useFocusReturn = (isCovered: () => boolean): void => {
  const { draft } = $composer();
  let focused: HTMLElement | undefined;

  watch(isCovered, async (covered) => {
    const holder = document.activeElement;
    if (covered) {
      focused = holder instanceof HTMLElement ? holder : undefined;
      return;
    }
    await nextTick();
    if (document.activeElement !== holder && document.activeElement !== document.body) return;
    if (focused?.isConnected) focused.focus();
    else if (focused) draft.focus();
  });
};
