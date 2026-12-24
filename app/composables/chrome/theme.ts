import { createSharedComposable, useLocalStorage, usePreferredColorScheme } from "@vueuse/core";
import type { Ref, WritableComputedRef } from "vue";

export type Theme = "dark" | "light";
export type ThemePick = Theme | "auto";

export interface ThemeSwitch {
  picked: Ref<ThemePick>;
  theme: WritableComputedRef<Theme>;
  toggle: () => void;
}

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
  watchEffect(() => document.documentElement.setAttribute("data-theme", theme.value));
  return {
    picked,
    theme,
    toggle: () => {
      theme.value = theme.value === "dark" ? "light" : "dark";
    },
  };
});
