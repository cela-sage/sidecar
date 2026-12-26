/** Settings are the user's and no project's, so they stand over the whole window. */
export const $settings = defineStore(() => {
  const isOpen = ref(false);

  const close = (): void => {
    isOpen.value = false;
  };

  const toggle = (): void => {
    isOpen.value = !isOpen.value;
  };

  return { close, isOpen, toggle };
});
