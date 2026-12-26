import {
  actor,
  blink,
  CHIEF,
  circle,
  Ease,
  glance,
  mix,
  openStage,
  pour,
  ring,
  route,
  share,
  show,
  standIn,
  waking,
} from "@cela/design/film";
import type { Act, Actor, Film, Ink, Point, Who } from "@cela/design/film";

export interface LeadFilm {
  /** Where the line across the chart runs. */
  bar: number;
  /** The middle of its card's top edge, where the chart's line comes down. */
  card: Point;
  chief: { at: Point; size: number };
  face: Point;
  isLeaving?: boolean;
  /** Holds the faces that the drawn ones stand in for. */
  scene: HTMLElement;
  size: number;
  who: Who;
}

export interface Leaving extends Pick<LeadFilm, "face" | "size"> {
  now: number;
  /** How they held themselves until then. */
  pose?: Act["pose"];
  someone: Actor;
}

export interface Newcomer {
  born: number;
  face: Point;
  /** Where it looks first, then ahead. */
  look: number;
  size: number;
  /** When the film hands over to the real face, which it blinks into. */
  until: number;
}

const RUN = 0.5;
const LET_GO = 0.1;
const MELT = 0.16;

/** When the ink of someone who leaves starts to run. */
export const RUNS = LET_GO + MELT * 0.6;

/** A drop that has just landed becomes someone. */
export const arrive = ({ born, face: [x, y], look, size, until }: Newcomer): { act: Act; inks: Ink[] } => {
  const grown = mix(0.72, 1, Ease.out(share(born, -0.04, 0.36)));
  const isDrop = born > 0 && born < 0.3;
  return {
    act: {
      ...waking(born - 0.14),
      opacity: born > -0.02 ? 1 : 0,
      pose: {
        ...glance(
          [
            [0, 0, 0],
            [0.3, look, 22],
            [0.75, 0, 0],
          ],
          born,
        ),
        lid: Math.min(blink(born, 0.7), blink(born, until - 0.12)),
      },
      size: size * grown,
      x,
      y,
    },
    inks: isDrop ? [{ goo: 20, shape: circle(size * 0.44 * grown), x, y }] : [],
  };
};

/** Someone shuts their eyes and turns back into a drop. */
export const melt = ({ face: [x, y], now, pose, size, someone }: Leaving): void => {
  const melted = Ease.inOut(share(now, 0.06, MELT));
  someone.act({
    color: 1 - melted,
    form: 1 - melted,
    open: 1 - share(now, 0, 0.08),
    opacity: now < LET_GO + MELT ? 1 : 0,
    ...(pose && { pose }),
    size: size * mix(1, 0.44, Ease.inOut(share(now, LET_GO, MELT))),
    x,
    y,
  });
};

/** One lead joins the chart or goes: the ink runs between Chief of Staff and its card, down the lines that are there. */
export const lead = (root: HTMLElement, options: LeadFilm): Film => {
  const {
    bar,
    card,
    chief: { at: seat, size: grown },
    face,
    isLeaving = false,
    scene,
    size,
    who,
  } = options;
  const stage = openStage(root);
  const chief = actor(stage.cast, CHIEF);
  const someone = actor(stage.cast, who);
  const [realChief, real] = [standIn(scene, CHIEF.name), standIn(scene, who.name)];
  const down: Point[] = [seat, [seat[0], bar], [card[0], bar], [card[0], face[1]], face];
  const run = pour(stage.back, {
    radius: size * 0.2,
    route: route(isLeaving ? down.toReversed() : down, 12),
    start: isLeaving ? RUNS : LET_GO,
    time: RUN,
    tip: isLeaving ? 13 : size * 0.36,
  });
  const length = run.land + (isLeaving ? 0.6 : 1.1);
  const toward = Math.sign(card[0] - seat[0]) * 24;

  const render = (now: number): void => {
    const isOver = now >= length;
    show(stage.svg, isOver ? 0 : 1);
    realChief(isOver);
    real(isOver && !isLeaving);
    if (isOver) return;
    const inks: Ink[] = [];
    run.run(now, inks);
    const gives = isLeaving ? ring(now - run.land + 0.06, { decay: 8, hz: 3 }) : -ring(now, { decay: 9, hz: 3 });
    chief.act({
      pose: {
        ...glance(
          [
            [0, 0, 0],
            [0.04, toward, -20],
            [length - 0.4, 0, 0],
          ],
          now,
        ),
        lid: blink(now, length - 0.12),
        squash: gives * 0.14,
      },
      size: grown,
      x: seat[0],
      y: seat[1],
    });
    if (isLeaving) melt({ face, now, size, someone });
    else {
      const born = arrive({ born: now - run.land, face, look: -toward, size, until: length - run.land });
      someone.act(born.act);
      inks.push(...born.inks);
    }
    stage.pool(inks);
  };
  return { length, render };
};
