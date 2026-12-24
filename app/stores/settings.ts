import { useLocalStorage } from "@vueuse/core";

export const $settings = defineStore(() => {
  const hasLatest = useLocalStorage("sc:latest", true);

  return { hasLatest };
});
