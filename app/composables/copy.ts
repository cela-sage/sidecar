export type CopyText = (text: string, said?: string) => Promise<void>;

export const useCopy = (): CopyText => {
  const toasts = $toasts();

  return async (text, said = "Copied") => {
    const isRefused = await navigator.clipboard.writeText(text).catch(() => true);
    if (isRefused) toasts.show("The clipboard refused the copy. Select it and copy it with ⌘C.", "destructive");
    else toasts.show(said);
  };
};
