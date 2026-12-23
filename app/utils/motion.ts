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

const resizeX = (el: HTMLElement, { duration: ms, ease: curve, width }: ResizeOptions): Animation | undefined => {
  const from = el.getBoundingClientRect().width;
  el.style.width = `${width}px`;
  if (isReduced()) return undefined;
  return el.animate([{ width: `${from}px` }, { width: `${width}px` }], {
    duration: ms ?? duration("base"),
    easing: curve ?? ease("out"),
  });
};

export const Motion = { duration, ease, isReduced, resizeX };
