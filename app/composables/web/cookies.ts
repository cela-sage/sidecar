import type { Ref } from "vue";
import type { ChromeCopy } from "~~/shared/types/web";

export interface ChromeCookiesOptions {
  onCopied?: () => void;
}

export interface ChromeCookies {
  copy: () => Promise<void>;
  failure: Ref<string | undefined>;
  held: Ref<ChromeCopy | undefined>;
  isCopying: Ref<boolean>;
  reread: () => Promise<void>;
}

export const useChromeCookies = ({ onCopied }: ChromeCookiesOptions = {}): ChromeCookies => {
  const { chromeCopy, importCookies, onCookies } = sidecarShell();
  const failure = ref<string>();
  const held = ref<ChromeCopy>();
  const isCopying = ref(false);

  const reread = async (): Promise<void> => {
    held.value = await chromeCopy?.();
  };

  const copy = async (): Promise<void> => {
    failure.value = undefined;
    isCopying.value = true;
    try {
      await importCookies?.();
    } catch {
      failure.value = "Chrome's cookies could not be read. Try again and press Allow when macOS asks.";
    } finally {
      isCopying.value = false;
    }
  };

  const off = onCookies?.(() => {
    failure.value = undefined;
    void reread();
    onCopied?.();
  });
  onScopeDispose(() => off?.());
  void reread();

  return { copy, failure, held, isCopying, reread };
};
