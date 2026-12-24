import { useLocalStorage } from "@vueuse/core";

export const $settings = defineStore(() => {
  const hasLatest = useLocalStorage("sc:latest", true);
  const hasMacNotices = useLocalStorage("sc:mac-notices", true);

  return { hasLatest, hasMacNotices };
});
