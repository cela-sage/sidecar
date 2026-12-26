import { blink, Ease, glance, mix, share } from "@cela/design/film";
import type { Point, Pose } from "@cela/design/film";

export interface Jump {
  from: Point;
  /** How high above the straight way it jumps. */
  height: number;
  size: [from: number, to: number];
  start: number;
  to: Point;
}

export interface Jumping {
  pose: Partial<Pose>;
  size: number;
  x: number;
  y: number;
}

export const FLIGHT = 0.6;
export const SETTLE = 0.62;

const CROUCH = 0.12;

const poseOf = ({ from, start, to }: Jump, now: number): Partial<Pose> => {
  const land = start + FLIGHT;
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

/** Someone gathers, jumps from one place to another and lands. */
export const jump = (move: Jump, now: number): Jumping => {
  const { from, height, size, start, to } = move;
  const flight = share(now, start, FLIGHT);
  const along = Ease.inOut(flight);
  return {
    pose: poseOf(move, now),
    size: mix(size[0], size[1], along),
    x: mix(from[0], to[0], along),
    y: mix(from[1], to[1], mix(flight ** 1.6, along, 0.4)) - height * Math.sin(flight * Math.PI),
  };
};
