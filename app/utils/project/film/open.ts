import { actor, blink, Ease, glance, mix, openStage, share, show } from "@cela/design/film";
import type { Actor, Film, Point, Pose, Who } from "@cela/design/film";

export interface Move {
  from: Point;
  /** How high above the straight way it jumps, in pixels. */
  height: number;
  /** The avatar that sits where it lands. */
  seat: HTMLElement;
  size: [from: number, to: number];
  start: number;
  to: Point;
  who: Who;
}

export interface OpenFilm {
  /** The avatars standing on the last screen. */
  leaving: HTMLElement[];
  moves: Move[];
}

interface Mover extends Move {
  actor: Actor;
  land: number;
}

const FLIGHT = 0.6;

const CROUCH = 0.12;
const SETTLE = 0.62;

const pose = ({ from, land, start, to }: Mover, now: number): Partial<Pose> => {
  const way = Math.sign(to[0] - from[0]) || 1;
  const crouch = -0.2 * Ease.out(share(now, start - CROUCH, CROUCH)) * (1 - share(now, start, 0.08));
  const air = 0.14 * Math.sin(share(now, start, FLIGHT) * Math.PI);
  const born = now - land;
  const splat = born > 0 ? -0.26 * Math.exp(-9 * born) * Math.cos(20 * born) : 0;
  return {
    ...glance(
      [
        [0, 0, 0],
        [Math.max(0.01, start - CROUCH - 0.1), way * 26, to[1] > from[1] ? 18 : -12],
        [land + 0.06, 20, 0],
        [land + 0.4, 0, 0],
      ],
      now,
    ),
    lid: Math.min(blink(now, start - 0.04), blink(now, land + SETTLE - 0.12)),
    squash: crouch + air + splat,
  };
};

/** The organization leaves the last screen of onboarding for its seats in the window: each one gathers, jumps and lands where it will be found from now on. */
export const open = (root: HTMLElement, { leaving, moves }: OpenFilm): Film => {
  const stage = openStage(root);
  const movers: Mover[] = moves.map((move) => ({
    ...move,
    actor: actor(stage.cast, move.who),
    land: move.start + FLIGHT,
  }));
  const length = Math.max(0, ...movers.map(({ land }) => land)) + SETTLE;

  const render = (now: number): void => {
    show(stage.svg, now >= length ? 0 : 1);
    for (const face of leaving) face.style.visibility = "hidden";
    for (const mover of movers) {
      const { actor: someone, from, height: rise, land, seat, size, start, to } = mover;
      const isSeated = now >= land + SETTLE;
      seat.style.visibility = isSeated ? "" : "hidden";
      const flight = share(now, start, FLIGHT);
      const along = Ease.inOut(flight);
      someone.act({
        opacity: isSeated ? 0 : 1,
        pose: pose(mover, now),
        size: mix(size[0], size[1], along),
        x: mix(from[0], to[0], along),
        y: mix(from[1], to[1], mix(flight ** 1.6, along, 0.4)) - rise * Math.sin(flight * Math.PI),
      });
    }
  };
  return { length, render };
};
