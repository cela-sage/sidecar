import { useSeenOnce } from "@cela/design";
import type { TemplateRef } from "vue";
import type { Theme } from "~/composables/chrome/theme";

export interface ThemedFrame {
  frame: TemplateRef<HTMLIFrameElement>;
  isLoaded: Ref<boolean>;
  isSeen: Readonly<Ref<boolean>>;
  onLoad: () => void;
  /** What the page is first drawn in, since a new address would load it again. */
  theme: Theme;
}

/** A page of its own drawn in place, in the template's `frame` under its `root`. It loads once seen, and follows the theme. */
export const useThemedFrame = (): ThemedFrame => {
  const look = useTheme();
  const frame = useTemplateRef<HTMLIFrameElement>("frame");
  const isLoaded = ref(false);

  const tell = (): void => PageFrame.tell({ frame: frame.value ?? undefined, theme: look.theme.value });

  const onLoad = (): void => {
    isLoaded.value = true;
    tell();
  };

  watch(look.theme, tell);

  return { frame, isLoaded, isSeen: useSeenOnce(useTemplateRef<HTMLElement>("root")), onLoad, theme: look.theme.value };
};
