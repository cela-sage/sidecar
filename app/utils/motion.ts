type Duration = "arrive" | "instant" | "quick" | "base" | "slow" | "travel";
type Ease = "in" | "out" | "in-out";

export interface ResizeOptions {
  duration?: number;
  ease?: string;
  width: number;
}

const token = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// A build shortens 600ms to .6s, so the unit is read with the number.
const duration = (name: Duration): number => {
  const time = token(`--duration-${name}`);
  return (Number.parseFloat(time) || 0) * (time.endsWith("ms") ? 1 : 1000);
};
const ease = (name: Ease): string => token(`--ease-${name}`);
const isReduced = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Held on its first frame until the next one is drawn, or the work that opens what it moves would spend its time unseen.
const resizeX = (el: HTMLElement, { duration: ms, ease: curve, width }: ResizeOptions): Animation | undefined => {
  const from = el.getBoundingClientRect().width;
  el.style.width = `${width}px`;
  if (isReduced()) return undefined;
  const motion = el.animate([{ width: `${from}px` }, { width: `${width}px` }], {
    duration: ms ?? duration("base"),
    easing: curve ?? ease("out"),
  });
  motion.pause();
  requestAnimationFrame(() => {
    if (motion.playState === "paused") motion.play();
  });
  return motion;
};

interface Look {
  background: string;
  box: DOMRect;
  color: string;
}

const lookOf = (el: Element): Look => {
  const { backgroundColor: background, color } = getComputedStyle(el);
  return { background, box: el.getBoundingClientRect(), color };
};

const grow = (el: Element, was: Look): void => {
  if (isReduced()) return;
  const now = lookOf(el);
  const held = { overflow: "hidden", whiteSpace: "nowrap" };
  const from = `translate(${was.box.right - now.box.right}px, ${was.box.top - now.box.top}px)`;
  el.animate(
    [
      {
        ...held,
        backgroundColor: was.background,
        color: was.color,
        height: `${was.box.height}px`,
        transform: from,
        width: `${was.box.width}px`,
      },
      {
        ...held,
        backgroundColor: now.background,
        color: now.color,
        height: `${now.box.height}px`,
        transform: "none",
        width: `${now.box.width}px`,
      },
    ],
    { duration: duration("slow"), easing: ease("out") },
  );
};

const footOf = (el: Element): number => {
  const [, slid = ""] = getComputedStyle(el).translate.split(" ");
  return el.getBoundingClientRect().bottom - (Number.parseFloat(slid) || 0);
};

const glide = (parts: Element[]): (() => void) => {
  if (isReduced()) return () => undefined;
  const stood = parts.map((el) => ({ el, foot: footOf(el) }));
  return () => {
    const moved = stood.flatMap(({ el, foot }) => (el.isConnected ? [{ by: foot - footOf(el), el }] : []));
    for (const { by, el } of moved.filter((one) => Math.abs(one.by) >= 1))
      el.animate([{ translate: `0 ${by}px` }, { translate: "0 0" }], {
        composite: "add",
        duration: duration("arrive"),
        easing: ease("out"),
      });
  };
};

const slideX = (el: Element, from: number): void => {
  if (isReduced()) return;
  el.animate([{ translate: `${from}px 0` }, { translate: "0 0" }], {
    duration: duration("slow"),
    easing: ease("out"),
  });
};

// A drawing inside may move for ever, so only what turned from one look to another is waited for.
const settled = async (el: Element): Promise<void> => {
  const turning = el.getAnimations({ subtree: true }).filter((one) => one instanceof CSSTransition);
  await Promise.allSettled(turning.map(({ finished }) => finished));
};

export const Motion = { duration, ease, glide, grow, isReduced, lookOf, resizeX, settled, slideX };
