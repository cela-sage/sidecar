import type { Ref } from "vue";
import type { ChromeCopy } from "~~/shared/types/web";

export interface ChromeCookiesOptions {
  onCopied?: () => void;
}

export interface ChromeCookies {
  copy: () => Promise<void>;
  failure: Ref<string | undefined>;
  held: Ref<ChromeCopy | undefined>;
  isBlocked: Ref<boolean>;
  isCopying: Ref<boolean>;
  openSettings: () => Promise<void>;
  reread: () => Promise<void>;
}

export const useChromeCookies = ({ onCopied }: ChromeCookiesOptions = {}): ChromeCookies => {
  const { chromeCopy, importCookies, onCookies, openFilesSettings } = sidecarShell();
  const failure = ref<string>();
  const held = ref<ChromeCopy>();
  const isBlocked = ref(false);
  const isCopying = ref(false);

  const reread = async (): Promise<void> => {
    held.value = await chromeCopy?.();
  };

  const copy = async (): Promise<void> => {
    failure.value = undefined;
    isBlocked.value = false;
    isCopying.value = true;
    try {
      const got = await importCookies?.();
      failure.value = got?.refusal;
      isBlocked.value = !!got?.isBlocked;
    } catch {
      failure.value = "Chrome's cookies could not be read. Try again in a moment.";
    } finally {
      isCopying.value = false;
    }
  };

  const openSettings = async (): Promise<void> => {
    if ((await openFilesSettings?.()) && isBlocked.value) await copy();
  };

  const off = onCookies?.(() => {
    failure.value = undefined;
    isBlocked.value = false;
    void reread();
    onCopied?.();
  });
  onScopeDispose(() => off?.());
  void reread();

  return { copy, failure, held, isBlocked, isCopying, openSettings, reread };
};
