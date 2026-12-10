export const $quickPrompt = defineStore(() => {
  const isOpen = ref(false);
  const text = ref("");

  const open = (): void => {
    isOpen.value = true;
  };

  const close = (): void => {
    isOpen.value = false;
    text.value = "";
  };

  return { close, isOpen, open, text };
});
