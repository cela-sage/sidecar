import {
  actor,
  blend,
  blink,
  CHIEF,
  circle,
  Ease,
  glance,
  leap,
  mix,
  openStage,
  pour,
  ring,
  route,
  scaled,
  share,
  show,
  spring,
  standIn,
} from "@cela/design/film";
import type { Film, Ink, Point, Who } from "@cela/design/film";
import { arrive } from "./lead";
import { CROUCH, readingEnd } from "./reading";

export interface DomainsFilm {
  bar: number;
  chief: { at: Point; size: number; from?: Point };
  leads: {
    card: Point;
    face: Point;
    start: number;
    who: Who;
  }[];
  scene: HTMLElement;
  size: number;
}

const RUN = 0.55;
const UP = 0.04;

export const domains = (
  root: HTMLElement,
  { bar, chief: { at: seat, from: was, size: grown }, leads, scene, size }: DomainsFilm,
): Film => {
  const stage = openStage(root);
  const from = readingEnd(stage);
  const drop = (grown / 32) * 15;
  const first = leads[0]?.start ?? 0.4;
  const chief = actor(stage.cast, CHIEF);
  const tile = scaled(chief.silhouette, 1 / 15);
  const glide = (now: number, [x, y]: Point): Point => {
    const part = Ease.inOut(share(now, 0, first));
    return [mix(x, seat[0], part), mix(y, seat[1], part)];
  };
  const jump = leap({
    crouch: CROUCH,
    from: [from.x, from.y],
    radius: (now) => mix(from.radius, drop, Ease.inOut(share(now, UP + 0.12, 0.62))),
    shape: (now) => blend(tile, circle(1), Ease.inOut(share(now, 0, 0.16))),
    start: UP,
    to: seat,
  });
  const realChief = standIn(scene, CHIEF.name);
  const people = leads.map(({ card, face, start, who }, at) => ({
    actor: actor(stage.cast, who),
    face,
    look: at < leads.length / 2 ? 22 : -22,
    real: standIn(scene, who.name),
    run: pour(stage.back, {
      radius: size * 0.2,
      route: route([seat, [seat[0], bar], [card[0], bar], [card[0], face[1]], face], 12),
      start,
      time: RUN,
      tip: size * 0.36,
    }),
  }));
  const length = Math.max(first, ...people.map(({ run }) => run.land)) + 1.1;

  const render = (now: number): void => {
    const isOver = now >= length;
    show(stage.svg, isOver ? 0 : 1);
    realChief(isOver);
    for (const { real } of people) real(isOver);
    if (isOver) return;
    const inks: Ink[] = [];
    const formed = was ? 1 : share(now, first + 0.12, 0.3);
    if (formed < 1) jump.run(now, inks);
    for (const { run } of people) run.run(now, inks);
    const [x, y] = was ? glide(now, was) : jump.at(now);
    chief.act({
      open: was ? 1 : spring(now - first - 0.3, { damping: 0.6, hz: 3.4 }),
      opacity: formed > 0 ? 1 : 0,
      pose: {
        ...glance(
          [
            [0, 0, 0],
            [first + 0.35, -26, -18],
            [first + 0.7, 26, -18],
            [length - 0.3, 0, 0],
          ],
          now,
        ),
        lid: blink(now, length - 0.12),
        squash: was ? ring(now - first, { decay: 9, hz: 3 }) * -0.14 : 0,
      },
      ...(formed < 1 && {
        shape: blend(circle(15), chief.silhouette, spring(now - first - 0.12, { damping: 0.55, hz: 2.6 })),
      }),
      size: grown,
      x,
      y,
    });
    for (const { actor: one, face, look, run } of people) {
      const born = arrive({ born: now - run.land, face, look, size, until: length - run.land });
      one.act(born.act);
      inks.push(...born.inks);
    }
    stage.pool(inks);
  };
  return { length, render };
};
