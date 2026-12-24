import type { ShallowRef } from "vue";

export interface Spot {
  at: [x: number, y: number];
  size: number;
}

export interface StepSpots {
  /** Everything a film can start from, by its `data-film`, as the step before left it. */
  spots: Readonly<ShallowRef<Record<string, Spot>>>;
  read: () => void;
}

export const useStepSpots = (root: () => HTMLElement | undefined): StepSpots => {
  const spots = shallowRef<Record<string, Spot>>({});
  const read = (): void => {
    const stage = root();
    if (!stage) return;
    const { x, y } = stage.getBoundingClientRect();
    const found = [...stage.querySelectorAll<HTMLElement>("[data-film]")].map((one): [string, Spot] => {
      const box = one.getBoundingClientRect();
      return [one.dataset.film ?? "", { at: [box.x - x + box.width / 2, box.y - y + box.height / 2], size: box.width }];
    });
    spots.value = Object.fromEntries(found);
  };
  return { read, spots };
};
