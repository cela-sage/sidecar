type UnfoldSide = "above" | "below";

interface Stood {
  opacity: string;
  size: Keyframe;
}

interface Move extends Record<"from" | "to", Stood> {
  box: HTMLElement;
  part: HTMLElement;
}

export interface UnfoldOptions {
  /** The box that hugs its words, such as a bubble. */
  boxOf: () => HTMLElement | undefined;
  /** The line that was pressed. */
  lineOf: () => HTMLElement | undefined;
  open: () => boolean;
  /** What opens in the box, once it is there. */
  partOf: () => HTMLElement | undefined;
}

export interface Unfold {
  foldUp: (part: Element, done: () => void) => Promise<void>;
  /** The side of the line it opens on. */
  side: Readonly<Ref<UnfoldSide>>;
  unfold: (part: Element, done: () => void) => Promise<void>;
}

// A box that closes may be wider than its style allows once closed, so the motion lifts that limit.
const sizeOf = (el: HTMLElement): Keyframe => {
  const { height, width } = getComputedStyle(el);
  return { height, maxWidth: "none", width };
};

// Markdown is parsed just after it is drawn, so what opens has its real height a frame later.
const nextFrame = (): Promise<number> => new Promise((resolve) => requestAnimationFrame(resolve));

/** A Transition's hooks for what opens inside a box in the page's flow: the box grows from the size it has, and the pressed line stays in place. */
export const useUnfold = ({ boxOf, lineOf, open, partOf }: UnfoldOptions): Unfold => {
  const side = ref<UnfoldSide>("above");
  let from: Stood | undefined;
  let leaving: HTMLElement | undefined;
  let moves: Animation[] = [];
  let runs = 0;
  let top = 0;

  const topOf = (): number => lineOf()?.getBoundingClientRect().top ?? 0;

  const still = (): void => {
    for (const one of moves) one.cancel();
    moves = [];
  };

  const rest = (): void => {
    still();
    boxOf()?.style.removeProperty("overflow");
  };

  // No line wraps while the box is still narrow.
  const holdWidth = (part: HTMLElement): void => {
    part.style.width = getComputedStyle(part).width;
  };

  const move = async ({ box, from: start, part, to }: Move): Promise<void> => {
    const options: KeyframeAnimationOptions = {
      duration: Motion.duration(open() ? "base" : "quick"),
      easing: Motion.ease("out"),
      fill: "forwards",
    };
    still();
    box.style.overflow = "clip";
    moves = [
      box.animate([start.size, to.size], options),
      part.animate([{ opacity: start.opacity }, { opacity: to.opacity }], options),
    ];
    await Promise.allSettled(moves.map((one) => one.finished));
  };

  const pickSide = async (): Promise<void> => {
    const moved = Math.abs(topOf() - top);
    if (moved < 1) return;
    const before = side.value;
    side.value = before === "above" ? "below" : "above";
    await nextTick();
    if (Math.abs(topOf() - top) < moved) return;
    side.value = before;
    await nextTick();
  };

  watch(
    open,
    () => {
      const box = boxOf();
      const part = partOf() ?? leaving;
      top = topOf();
      from = box && { opacity: part ? getComputedStyle(part).opacity : "0", size: sizeOf(box) };
      if (part) holdWidth(part);
    },
    { flush: "pre" },
  );

  return {
    foldUp: async (part, done) => {
      const run = ++runs;
      if (part instanceof HTMLElement) leaving = part;
      await nextTick();
      const box = boxOf();
      if (box && from && part instanceof HTMLElement && run === runs && !Motion.isReduced()) {
        still();
        part.style.display = "none";
        const size = sizeOf(box);
        part.style.removeProperty("display");
        await move({ box, from, part, to: { opacity: "0", size } });
      }
      done();
      if (run !== runs) return;
      leaving = undefined;
      rest();
    },
    side: readonly(side),
    unfold: async (part, done) => {
      const run = ++runs;
      await nextTick();
      still();
      await pickSide();
      const box = boxOf();
      if (box && from && part instanceof HTMLElement && run === runs && !Motion.isReduced()) {
        holdWidth(part);
        void move({ box, from, part, to: from });
        await nextFrame();
        if (run === runs) {
          still();
          part.style.removeProperty("width");
          const size = sizeOf(box);
          holdWidth(part);
          await move({ box, from, part, to: { opacity: "1", size } });
        }
        if (run === runs) part.style.removeProperty("width");
      }
      done();
      if (run === runs) rest();
    },
  };
};
