import { Space } from "@cela/design";

export interface ChiefSpaceOptions {
  dismiss: () => void;
  focus: () => void;
  isInFront: () => boolean;
}

export type SpaceWay = "in" | "out";

export interface SpaceCrossing {
  isInto: boolean;
  run: () => void;
}

export interface ChiefSpace {
  cross: (crossing: SpaceCrossing) => Promise<void>;
  crossing: Readonly<Ref<SpaceWay | undefined>>;
  leave: () => void;
}

export const useChiefSpace = ({ dismiss, focus, isInFront }: ChiefSpaceOptions): ChiefSpace => {
  const crossing = ref<SpaceWay>();
  let isRunning = false;
  let turn = 0;

  const isUnderCover = (): boolean => $settings().isOpen || $leaving().isShown || $project().flow.isShown;

  // What moves is named only while it does, because a named box is drawn over everything else that `Space` moves.
  const cross = async ({ isInto, run }: SpaceCrossing): Promise<void> => {
    if (isRunning || isInto === isInFront() || isUnderCover()) return run();
    const own = ++turn;
    crossing.value = isInto ? "in" : "out";
    await nextTick();
    await Space.move(() => {
      isRunning = true;
      dismiss();
      run();
      isRunning = false;
      if (isInto) focus();
    });
    if (own === turn) crossing.value = undefined;
  };

  const leave = (): void => {
    const nav = $nav();
    const [before] = nav.recent;
    if (before) nav.go(before);
    else $project().lead.open();
  };

  return { cross, crossing: readonly(crossing), leave };
};
