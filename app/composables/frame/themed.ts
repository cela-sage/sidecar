import { useSeenOnce } from "@cela/design";
import type { MaybeRefOrGetter, TemplateRef } from "vue";
import type { Theme } from "~/composables/chrome/theme";

export interface ThemedFrameOptions {
  who?: MaybeRefOrGetter<string | undefined>;
}

export interface ThemedFrame {
  frame: TemplateRef<HTMLIFrameElement>;
  isLoaded: Ref<boolean>;
  isSeen: Readonly<Ref<boolean>>;
  onLoad: () => void;
  theme: Theme;
}

export const useThemedFrame = ({ who }: ThemedFrameOptions = {}): ThemedFrame => {
  const look = useTheme();
  const frame = useTemplateRef<HTMLIFrameElement>("frame");
  const isLoaded = ref(false);

  const tell = (): void =>
    PageFrame.tell({ frame: frame.value ?? undefined, theme: look.theme.value, who: toValue(who) });

  const onLoad = (): void => {
    isLoaded.value = true;
    tell();
  };

  watch([look.theme, () => toValue(who)], tell);

  return { frame, isLoaded, isSeen: useSeenOnce(useTemplateRef<HTMLElement>("root")), onLoad, theme: look.theme.value };
};
