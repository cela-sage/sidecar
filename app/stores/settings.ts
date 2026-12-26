import type { WindowSettings } from "~~/shared/types/settings";

export const $settings = defineStore(() => {
  const saved = $saved();
  const isOpen = ref(false);

  const close = (): void => {
    isOpen.value = false;
  };

  const toggle = (): void => {
    isOpen.value = !isOpen.value;
  };

  const heard = ({ chatDetail, hasLatest, theme }: WindowSettings): void => {
    saved.chat.detail = chatDetail ?? saved.chat.detail;
    saved.org.hasLatest = hasLatest ?? saved.org.hasLatest;
    saved.look.theme = theme ?? saved.look.theme;
  };

  return { close, heard, isOpen, toggle };
});
