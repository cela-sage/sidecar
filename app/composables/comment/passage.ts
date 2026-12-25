import { useEventListener, useTimeoutFn } from "@vueuse/core";
import { selectionIn } from "~~/lib/web/page/selection";

const HIGHLIGHT = "sidecar-selection";

const paneOf = (el: HTMLElement): HTMLElement => {
  for (let up = el.parentElement; up; up = up.parentElement)
    if (["auto", "scroll"].includes(getComputedStyle(up).overflowY)) return up;
  return document.documentElement;
};

// The note keeps the passage's lines, which selectionIn flattens for a one-line excerpt.
const passageOf = (text: string): string =>
  text
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** Selecting words of a chat message opens the note box a tick after the release that still changes them. */
export const usePassageNote = (): void => {
  const { remark } = $composer();

  const open = (): void => {
    const selection = selectionIn(document);
    const box = selection?.block?.closest<HTMLElement>("[data-cmt-chat]");
    const { cmtChat: key, cmtLabel: message, cmtTell: source } = box?.dataset ?? {};
    if (!selection || !box || !message || !source) return;
    const quote = passageOf(document.getSelection()?.toString() ?? "") || selection.quote;
    remark.start({
      at: selection.end,
      key,
      remark: { message, note: "", quote, source },
      words: { pane: paneOf(box), range: selection.range },
    });
  };

  const { start: settle } = useTimeoutFn(open, 0, { immediate: false });
  const unlight = (): void => void CSS.highlights.delete(HIGHLIGHT);

  useEventListener(document, "mouseup", ({ button }) => button === 0 && settle(), { capture: true });
  watch(
    () => remark.open?.words?.range,
    (range) => (range ? CSS.highlights.set(HIGHLIGHT, new Highlight(range)) : unlight()),
  );
  onScopeDispose(unlight);
};
