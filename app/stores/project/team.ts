import type { Point } from "@cela/design/film";

export interface TeamCarried {
  /** How far it is from where it stood. */
  by: Point;
  id: string;
  /** The domain whose lead takes it if it is let go here. */
  into?: string;
  isLanding: boolean;
  width: number;
}

/** The team the user has in hand on the chart, to give it another name or another lead. */
export const $projectTeam = defineStore(() => {
  const flow = $projectFlow();
  const chart = $projectChart();
  const ask = $projectAsk();
  const typing = ref<string>();
  const carried = ref<TeamCarried>();
  const isDragging = ref(false);

  // The end of a drag is a click on the team too.
  const type = (id: string): void => {
    if (!isDragging.value) typing.value = id;
  };

  const leave = (): void => {
    typing.value = undefined;
  };

  const rename = (id: string, text: string): void => {
    if (typing.value !== id) return;
    leave();
    const name = text.trim();
    if (name && name !== chart.find(id)?.team?.name) ask.made(chart.rename(id, name));
  };

  const takeOut = (id: string): void => ask.made(chart.remove(id));

  const put = (): void => {
    const was = carried.value;
    carried.value = undefined;
    if (was?.into && chart.find(was.id)) ask.made(chart.move(was.id, was.into));
  };

  const onStep = (): void => {
    leave();
    carried.value = undefined;
  };
  watch(() => flow.step, onStep);

  return { carried, isDragging, leave, put, rename, takeOut, type, typing };
});
