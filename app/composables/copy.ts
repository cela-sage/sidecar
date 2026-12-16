export type CopyText = (text: string, said?: string) => Promise<void>;

export const useCopy = (): CopyText => {
  const chrome = useChrome();

  return async (text, said = "Copied") => {
    const isRefused = await navigator.clipboard.writeText(text).catch(() => true);
    if (isRefused) chrome.toast("The clipboard refused the copy. Select it and copy it with ⌘C.", "destructive");
    else chrome.toast(said);
  };
};
