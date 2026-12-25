import { Grow, type Growth } from "@cela/design";

export interface GrowthHooks {
  foldUp: (panel: Element, done: () => void) => Promise<void>;
  unfold: (panel: Element, done: () => void) => Promise<void>;
}

/** A Transition's hooks for a panel that stands in the page's own layout. It grows out of a control and folds back into it, or only shows where `growthOf` finds none. */
export const useGrowth = (growthOf: (panel: HTMLElement) => Growth | undefined): GrowthHooks => {
  const play = async (panel: Element, run: (growth: Growth) => Promise<void>): Promise<void> => {
    const growth = panel instanceof HTMLElement ? growthOf(panel) : undefined;
    if (growth) await run(growth);
  };
  return {
    foldUp: async (panel, done) => {
      await play(panel, Grow.close);
      done();
    },
    unfold: async (panel, done) => {
      await play(panel, Grow.open);
      done();
    },
  };
};
