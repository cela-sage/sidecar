import { useLocalStorage } from "@vueuse/core";

export const $settings = defineStore(() => {
  const isOpen = ref(false);
  const hasLatest = useLocalStorage("sc:latest", true);

  const close = (): void => {
    isOpen.value = false;
  };

  const toggle = (): void => {
    isOpen.value = !isOpen.value;
  };

  return { close, hasLatest, isOpen, toggle };
});
