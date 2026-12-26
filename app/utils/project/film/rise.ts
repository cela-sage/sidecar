import { actor, openStage, show } from "@cela/design/film";
import type { Film, Point, Who } from "@cela/design/film";
import { melt, RUNS } from "./lead";
import { toss, type Toss } from "./toss";

export interface Rise {
  at: number;
  from: Point;
  size: number;
  to: Point;
  who: Who;
}

export const RISE = 0.62;

export const rise = (root: HTMLElement, { at, from, size, to, who }: Rise): Film => {
  const stage = openStage(root);
  const someone = actor(stage.cast, who);
  const drop = (size / 32) * 15;
  const run: Toss = {
    from,
    goo: 24,
    height: 0,
    radius: [drop * 0.7, drop * 0.5],
    start: RUNS,
    time: RISE - RUNS,
    to,
  };
  const render = (time: number): void => {
    const now = time - at;
    show(stage.svg, now >= RISE ? 0 : 1);
    melt({ face: from, now, size, someone });
    stage.pool(toss(run, now));
  };
  return { length: at + RISE, render };
};
