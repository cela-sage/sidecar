import type { WindowSettings } from "~~/shared/types/settings";

/** Settings are the user's and no project's, so they stand over the whole window. */
export const $settings = defineStore(() => {
  const saved = $saved();
  const isOpen = ref(false);

  const close = (): void => {
    isOpen.value = false;
  };

  const toggle = (): void => {
    isOpen.value = !isOpen.value;
  };

  /** Takes what Chief of Staff or a terminal changed, which the window keeps itself. */
  const heard = ({ chatDetail, hasLatest, theme }: WindowSettings): void => {
    saved.chat.detail = chatDetail ?? saved.chat.detail;
    saved.org.hasLatest = hasLatest ?? saved.org.hasLatest;
    saved.look.theme = theme ?? saved.look.theme;
  };

  return { close, heard, isOpen, toggle };
});
