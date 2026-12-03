type Duration = "instant" | "quick" | "base" | "slow";
type Ease = "out" | "in-out";

export interface ResizeOptions {
  duration?: number;
  ease?: string;
}

const token = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const duration = (name: Duration): number => tokenPx(`--duration-${name}`);
const ease = (name: Ease): string => token(`--ease-${name}`);
const isReduced = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

const resizeX = (el: HTMLElement, width: number, options: ResizeOptions = {}): Animation | undefined => {
  const from = el.getBoundingClientRect().width;
  el.style.width = `${width}px`;
  if (isReduced()) return undefined;
  return el.animate([{ width: `${from}px` }, { width: `${width}px` }], {
    duration: options.duration ?? duration("base"),
    easing: options.ease ?? ease("out"),
  });
};

export const Motion = { duration, ease, isReduced, resizeX };
