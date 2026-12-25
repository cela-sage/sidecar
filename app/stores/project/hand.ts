import type { Point } from "@cela/design/film";
import { $ask } from "./talk/ask.ts";
import { $chart } from "./chart.ts";
import { $flow } from "./flow.ts";

export interface TeamPlace {
  /** Its place among the other teams there. */
  at: number;
  /** The domain whose lead has it there. Left out, it goes back where it stood. */
  into?: string;
}

export interface TeamCarried extends TeamPlace {
  /** How far it is from where it stood. */
  by: Point;
  id: string;
  isLanding: boolean;
  width: number;
}

/** The team the user has in hand on the chart, to give it another name or another place. */
export const $hand = defineStore(() => {
  const flow = $flow();
  const chart = $chart();
  const ask = $ask();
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
    const from = was && chart.find(was.id);
    if (!was?.into || !from) return;
    const { at, id, into } = was;
    if (from.domain.id !== into || from.teamAt !== at) ask.made(chart.move(id, { at, into }));
  };

  const onStep = (): void => {
    leave();
    carried.value = undefined;
  };
  watch(() => flow.step, onStep);

  return { carried, isDragging, leave, put, rename, takeOut, type, typing };
});
