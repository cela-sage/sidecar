import {
  actor,
  blend,
  blink,
  CHIEF,
  circle,
  Ease,
  glance,
  hop,
  leap,
  mix,
  openStage,
  scaled,
  share,
  show,
  spring,
  standIn,
  waking,
} from "@cela/design/film";
import type { Film, Ink, Point, Who } from "@cela/design/film";
import { tileOf } from "./name";
import type { Mark } from "./name";

export interface CreateFilm {
  chief: { at: Point; size: number };
  leads: { at: Point; size: number; start: number; who: Who }[];
  mark: Mark;
  /** Holds the faces that the drawn ones stand in for. */
  scene: HTMLElement;
}

const FILL = 0.06;
const UP = 0.38;
const THROW = 0.52;

/** The mark just named fills with ink and jumps up as Chief of Staff, who hops and throws every lead into place. */
export const create = (root: HTMLElement, { chief: top, leads, mark, scene }: CreateFilm): Film => {
  const stage = openStage(root);
  const drop = (top.size / 32) * 15;
  const tile = tileOf(mark);
  const jump = leap({ from: mark.at, radius: () => drop, start: UP, to: top.at });
  const chief = actor(stage.cast, CHIEF);
  const realChief = standIn(scene, CHIEF.name);
  const people = leads.map((lead) => ({
    ...lead,
    actor: actor(stage.cast, lead.who),
    land: lead.start + THROW,
    real: standIn(scene, lead.who.name),
  }));
  const first = leads[0]?.start ?? 1.3;
  const length = Math.max(first, ...people.map(({ land }) => land)) + 1;

  const fill = (now: number): Ink[] => {
    const full = Ease.out(share(now, FILL, 0.24));
    const round = Ease.inOut(share(now, UP - 0.14, 0.14));
    if (full <= 0) return [];
    const shape = scaled(blend(tile, circle(drop), round), mix(0.35, 1, full));
    return [{ angle: Math.PI / 2, shape, stretch: 1 - 0.16 * round, x: mark.at[0], y: mark.at[1] }];
  };

  const spotOf =
    (home: Point) =>
    (along: number): Point => [
      mix(top.at[0], home[0], along),
      mix(top.at[1] + 20, home[1], along ** 1.8) - 60 * Math.sin(along * Math.PI),
    ];

  const render = (now: number): void => {
    const isOver = now >= length;
    show(stage.svg, isOver ? 0 : 1);
    realChief(isOver);
    for (const { real } of people) real(isOver);
    if (isOver) return;
    const formed = share(now, UP + 0.36, 0.3);
    const inks: Ink[] = now < UP ? fill(now) : [];
    if (now >= UP && formed < 1) jump.run(now, inks);
    const [x, y] = jump.at(now);
    chief.act({
      open: spring(now - UP - 0.56, { damping: 0.6, hz: 3.4 }),
      opacity: formed > 0 ? 1 : 0,
      pose: {
        ...glance(
          [
            [0, 0, 0],
            [first + 0.3, -20, -20],
            [first + 0.6, 20, -20],
            [length - 0.35, 0, 0],
          ],
          now,
        ),
        ...hop(now - first + 0.16, 5),
        lid: Math.min(blink(now, first - 0.1), blink(now, length - 0.12)),
      },
      ...(formed < 1 && {
        shape: blend(circle(15), chief.silhouette, spring(now - UP - 0.36, { damping: 0.55, hz: 2.6 })),
      }),
      size: top.size,
      x,
      y,
    });

    for (const { actor: one, at: home, land, size, start } of people) {
      const flight = share(now, start, THROW);
      if (flight > 0 && flight < 1) {
        const spot = spotOf(home);
        const [px, py] = spot(flight);
        const [ax, ay] = spot(Math.max(0, flight - 0.04));
        inks.push({
          angle: Math.atan2(py - ay, px - ax),
          goo: 30,
          shape: circle(mix(9, size * 0.42, flight)),
          stretch: 1 + Math.min(0.4, Math.hypot(px - ax, py - ay) / 50),
          x: px,
          y: py,
        });
      }
      const born = now - land;
      const splat = -0.3 * Math.exp(-9 * Math.max(0, born)) * Math.cos(20 * Math.max(0, born));
      one.act({
        ...waking(born - 0.06),
        opacity: born >= 0 ? 1 : 0,
        pose: {
          ...glance(
            [
              [0, 0, 0],
              [land + 0.2, (top.at[0] - home[0]) / 9, 20],
              [land + 0.7, 0, 0],
            ],
            now,
          ),
          lid: blink(now, length - 0.12),
          squash: splat,
        },
        size,
        x: home[0],
        y: home[1],
      });
    }
    stage.pool(inks);
  };
  return { length, render };
};
