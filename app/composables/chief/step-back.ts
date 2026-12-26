import type { Ref } from "vue";

const TOP = 44;
const SCALE = 0.92;
const RADIUS = 16;
const HEAD = 12;

export interface StepBackOptions {
  back: () => number;
  project: () => HTMLElement;
}

export interface StepBack {
  foot: ComputedRef<number>;
  low: Ref<number>;
  radius: number;
  width: ComputedRef<number>;
}

export const useStepBack = ({ back, project }: StepBackOptions): StepBack => {
  const layout = $layout();
  const low = ref(0);
  let lift = 0;
  const at = (region: string): HTMLElement[] => [
    ...project().querySelectorAll<HTMLElement>(`[data-region="${region}"]`),
  ];

  // Read once before it moves, since a read between two writes lays the whole window out again.
  const measure = (): void => {
    const [name] = at("side-project");
    lift = name ? Math.max(0, layoutBoxOf(name).y - HEAD) : 0;
    low.value = at("edge")[0]?.offsetHeight ?? 0;
  };

  // On its way it is one picture the window only scales, or every frame would draw the whole project again at another size.
  const place = (now: number): void => {
    const isBack = now > 0;
    const el = project();
    el.style.willChange = isBack && now < 1 ? "transform" : "";
    el.style.transform = isBack ? `translateY(${TOP * now}px) scale(${1 - (1 - SCALE) * now})` : "";
    el.style.clipPath = isBack ? `inset(0 0 ${low.value * now}px round ${RADIUS * now}px)` : "";
    for (const side of at("side-rows")) side.style.translate = isBack ? `0 ${-lift * now}px` : "";
    for (const one of at("side-settings")) one.style.opacity = isBack ? `${Math.max(0, 1 - 2 * now)}` : "";
    for (const one of at("composer-dock")) one.style.opacity = isBack ? `${1 - now}` : "";
  };

  watch(back, (now, before) => {
    if (!before) measure();
    place(now);
  });
  onScopeDispose(() => place(0));

  return {
    foot: computed(() => TOP + SCALE * (layout.height - low.value)),
    low,
    radius: RADIUS,
    width: computed(() => SCALE * layout.width),
  };
};
