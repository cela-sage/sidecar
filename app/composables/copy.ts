import { useClipboard } from "@vueuse/core";

export type CopyText = (text: string, said?: string) => Promise<void>;

export const useCopy = (): CopyText => {
  const chrome = useChrome();
  const { copy, isSupported } = useClipboard();

  const refuse = (): void => {
    chrome.toast("The clipboard refused the copy", "destructive");
  };

  return async (text, said = "Copied") => {
    if (!isSupported.value) {
      refuse();
      return;
    }
    try {
      await copy(text);
      chrome.toast(said);
    } catch {
      refuse();
    }
  };
};
