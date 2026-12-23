type Duration = "arrive" | "instant" | "quick" | "base" | "slow" | "travel";
type Ease = "in" | "out" | "in-out";

export interface ResizeOptions {
  duration?: number;
  ease?: string;
  width: number;
}

const token = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const duration = (name: Duration): number => tokenPx(`--duration-${name}`);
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
