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

// Where the page puts its lower edge, whatever slide it is still on, so a slide that starts during another only adds to it.
const footOf = (el: Element): number => {
  const [, slid = ""] = getComputedStyle(el).translate.split(" ");
  return el.getBoundingClientRect().bottom - (Number.parseFloat(slid) || 0);
};

/** Holds where each of these stands, and once the page has moved them, slides them from there at the pace a bubble grows. */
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

export const Motion = { duration, ease, glide, isReduced, resizeX };
