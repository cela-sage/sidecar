import { circle, Ease, mix, share } from "@cela/design/film";
import type { Ink, Point } from "@cela/design/film";

export interface Toss {
  from: Point;
  /** How far ink reaches for the ink beside it. */
  goo: number;
  height: number;
  radius: [from: number, to: number];
  start: number;
  time: number;
  to: Point;
}

/** A drop thrown from one place to another, long while it is fast. */
export const toss = ({ from, goo, height, radius, start, time, to }: Toss, now: number): Ink[] => {
  const flight = share(now, start, time);
  if (now < start || flight >= 1) return [];
  const spot = (along: number): Point => [
    mix(from[0], to[0], Ease.inOut(along)),
    mix(from[1], to[1], mix(along ** 1.6, Ease.inOut(along), 0.4)) - height * Math.sin(along * Math.PI),
  ];
  const [x, y] = spot(flight);
  const [ax, ay] = spot(Math.max(0, flight - 0.04));
  return [
    {
      angle: Math.atan2(y - ay, x - ax),
      goo,
      shape: circle(mix(radius[0], radius[1], flight)),
      stretch: 1 + Math.min(0.42, Math.hypot(x - ax, y - ay) / 70),
      x,
      y,
    },
  ];
};
