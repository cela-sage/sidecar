import { useRafFn } from "@vueuse/core";
import { clamp, isEqual } from "es-toolkit";
import type { CSSProperties, ShallowRef } from "vue";
import type { ViewBox } from "~/types/frame";
import type { OpenRemark } from "~/stores/composer/remark";

const BAR = { height: 44, inset: 16, width: 320 };
const GAP = 8;
const EDGE = 8;

export interface NotePlace {
  /** The words are out of sight, so the bar waits at the edge they left by. */
  isAway: boolean;
  style: CSSProperties;
}

/** Stands the note's bar over its words, its text in line with theirs, and moves it with them inside the chat. */
export const useNotePlace = ({ at, words }: OpenRemark): Readonly<ShallowRef<NotePlace>> => {
  const frameOf = (): ViewBox =>
    words?.pane.getBoundingClientRect() ?? { bottom: window.innerHeight, left: 0, right: window.innerWidth, top: 0 };

  let seen = words?.range.getBoundingClientRect() ?? at;
  const isAbove = seen.top - GAP - BAR.height - EDGE >= frameOf().top;
  const head = EDGE + (isAbove ? BAR.height : 0);
  const foot = EDGE + (isAbove ? 0 : BAR.height);

  // The bar grows with its text, so CSS holds it inside the chat by its own height.
  const measure = (): NotePlace => {
    const frame = frameOf();
    const box = words?.range.getBoundingClientRect();
    if (box?.width) seen = box;
    const width = Math.min(BAR.width, frame.right - frame.left - 2 * EDGE);
    const left = clamp(seen.left - BAR.inset, frame.left + EDGE, frame.right - EDGE - width);
    const top = isAbove ? Math.min(seen.top - GAP, frame.bottom - EDGE) : Math.max(seen.bottom + GAP, frame.top + EDGE);
    const lift = isAbove
      ? `max(-100%, ${frame.top + EDGE - top}px)`
      : `min(0px, calc(${frame.bottom - EDGE - top}px - 100%))`;
    return {
      isAway: !box?.width || box.bottom <= frame.top + head || box.top >= frame.bottom - foot,
      style: { left: `${left}px`, top: `${top}px`, translate: `0 ${lift}`, width: `${width}px` },
    };
  };

  const place = shallowRef(measure());
  useRafFn(() => {
    const next = measure();
    if (!isEqual(next, place.value)) place.value = next;
  });
  return place;
};
