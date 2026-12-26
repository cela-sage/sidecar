import type { Ref } from "vue";

// Away from the window's top, so what is global has that row to itself.
const TOP = 44;
const SCALE = 0.92;
const RADIUS = 16;
/** What the sidebar keeps over the project's name once the row of Settings is gone from it. */
const HEAD = 12;

export interface StepBackOptions {
  /** From 0, where the project fills the window, to 1. */
  back: () => number;
  project: () => HTMLElement;
}

export interface StepBack {
  /** Where the project ends on the window once it stands back. */
  foot: ComputedRef<number>;
  /** How high the window's bottom edge is, which the project leaves to the plan's limits, since they stay as they are. */
  low: Ref<number>;
  /** How round its corners are now. */
  radius: ComputedRef<number>;
  /** How wide it is once it stands back. */
  width: ComputedRef<number>;
}

/** The whole project gets smaller as one piece behind Chief of Staff, and leaves the window's own parts at their size. */
export const useStepBack = ({ back, project }: StepBackOptions): StepBack => {
  const layout = $layout();
  const low = ref(0);
  const at = (region: string): HTMLElement[] => [
    ...project().querySelectorAll<HTMLElement>(`[data-region="${region}"]`),
  ];

  const lift = (): number => {
    const [name] = at("side-project");
    return name ? Math.max(0, layoutBoxOf(name).y - HEAD) : 0;
  };

  const radius = computed(() => RADIUS * back());

  const place = (now: number): void => {
    const isBack = now > 0;
    const el = project();
    el.style.transform = isBack ? `translateY(${TOP * now}px) scale(${1 - (1 - SCALE) * now})` : "";
    el.style.clipPath = isBack ? `inset(0 0 ${low.value * now}px round ${radius.value}px)` : "";
    for (const side of at("side-rows")) side.style.translate = isBack ? `0 ${-lift() * now}px` : "";
    for (const one of at("side-settings")) one.style.opacity = isBack ? `${Math.max(0, 1 - 2 * now)}` : "";
    for (const one of at("composer-dock")) one.style.opacity = isBack ? `${1 - now}` : "";
  };

  watch(back, (now, before) => {
    if (!before) low.value = at("edge")[0]?.offsetHeight ?? 0;
    place(now);
  });
  onScopeDispose(() => place(0));

  return {
    foot: computed(() => TOP + SCALE * (layout.height - low.value)),
    low,
    radius,
    width: computed(() => SCALE * layout.width),
  };
};
