import { type MaybeComputedElementRef, unrefElement, useMutationObserver } from "@vueuse/core";
import type { PromptRemark } from "~/utils/composer";

const HIGHLIGHT = "sidecar-passage";

export interface PassageMarksOptions {
  column: MaybeComputedElementRef;
  /** The chat whose draft holds the notes. */
  keyOf: () => string | undefined;
}

interface Point {
  node: Text;
  offset: number;
}

// Matched with every space taken out, because a selection across paragraphs reads newlines that the text nodes do not hold.
const pointsOf = (root: Element): { hay: string; points: Point[] } => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const points: Point[] = [];
  let hay = "";
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!(node instanceof Text)) continue;
    for (let offset = 0; offset < node.data.length; offset += 1) {
      const char = node.data.charAt(offset);
      if (/\s/.test(char)) continue;
      hay += char;
      points.push({ node, offset });
    }
  }
  return { hay, points };
};

const rangeIn = (root: Element, quote: string): Range | undefined => {
  const needle = quote.replace(/\s+/g, "");
  if (!needle) return undefined;
  const { hay, points } = pointsOf(root);
  const at = hay.indexOf(needle);
  const start = points[at];
  const end = points[at + needle.length - 1];
  if (at === -1 || !start || !end) return undefined;
  const range = document.createRange();
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset + 1);
  return range;
};

const rangeOf = (column: Element, { message, quote }: PromptRemark): Range | undefined => {
  for (const one of column.querySelectorAll<HTMLElement>("[data-cmt-blocks]")) {
    if (one.dataset.cmtLabel !== message) continue;
    const range = rangeIn(one, quote);
    if (range) return range;
  }
  return undefined;
};

// A ticket opens over the chat behind it, and the browser holds one highlight by this name for both.
const painted = new Map<symbol, Range[]>();
const light = (): void => void CSS.highlights.set(HIGHLIGHT, new Highlight(...[...painted.values()].flat()));

/** Keeps every passage a note waits on highlighted in its chat until the message goes. */
export const usePassageMarks = ({ column, keyOf }: PassageMarksOptions): void => {
  const { draft } = $composer();
  const mine = Symbol("passage-marks");
  const remarks = computed(() =>
    (draft.heldOf(keyOf())?.blocks ?? []).flatMap(({ isReply, remark }) => (remark && !isReply ? [remark] : [])),
  );
  let frame = 0;

  const paint = (): void => {
    frame = 0;
    const root = unrefElement(column);
    if (!root) return;
    painted.set(
      mine,
      remarks.value.flatMap((one) => rangeOf(root, one) ?? []),
    );
    light();
  };

  const schedule = (): void => {
    frame ||= requestAnimationFrame(paint);
  };

  watch([remarks, () => unrefElement(column)], schedule, { immediate: true });
  useMutationObserver(column, schedule, { characterData: true, childList: true, subtree: true });
  onScopeDispose(() => {
    cancelAnimationFrame(frame);
    painted.delete(mine);
    light();
  });
};
