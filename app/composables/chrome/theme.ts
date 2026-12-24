import { createSharedComposable, useLocalStorage, usePreferredColorScheme } from "@vueuse/core";
import type { Ref, WritableComputedRef } from "vue";

export type Theme = "dark" | "light";
export type ThemePick = Theme | "auto";

export interface ThemeSwitch {
  picked: Ref<ThemePick>;
  theme: WritableComputedRef<Theme>;
  toggle: () => void;
}

// Every colour turns in one frame, because a button easing into the new theme on its own reads as a flash beside the page that cut to it.
const paint = (theme: Theme): void => {
  const root = document.documentElement;
  root.setAttribute("data-turning", "");
  root.setAttribute("data-theme", theme);
  root.getBoundingClientRect();
  root.removeAttribute("data-turning");
};

// The key the boot script in nuxt.config reads, so a reload paints the chosen theme before Vue mounts.
export const useTheme = createSharedComposable((): ThemeSwitch => {
  const picked = useLocalStorage<ThemePick>("cela-theme", "dark");
  const system = usePreferredColorScheme();
  const theme = computed<Theme>({
    get: () => {
      if (picked.value !== "auto") return picked.value;
      return system.value === "light" ? "light" : "dark";
    },
    set: (next) => {
      picked.value = next;
    },
  });
  watch(theme, paint, { flush: "sync", immediate: true });
  return {
    picked,
    theme,
    toggle: () => {
      theme.value = theme.value === "dark" ? "light" : "dark";
    },
  };
});
