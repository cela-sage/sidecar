import { mix, rippled, scaled, type Body, type Knock, type Pose, type Shape } from "@cela/design/film";

export const FACE = 32;
const LEAN = 3.2;

export type Spot = [number, number];

export interface Figure {
  goo: number;
  knocks?: Knock[];
  pose: Partial<Pose>;
  /** Seen from its middle, in a face's 32 units. */
  shape: Shape;
  size: number;
  /** Pulled long along an angle, on top of its pose. */
  pull?: { angle: number; by: number };
  x: number;
  y: number;
}

/** A face's outline as ink, squashed and leaned from its feet the way Ink's avatar is, so the eyes drawn over it stay in place. */
export const bodyOf = ({ goo, knocks = [], pose, pull, shape, size, x, y }: Figure, now: number): Body => {
  const { lift = 0, squash = 0, yaw = 0 } = pose;
  const lean = (LEAN * Math.sin((yaw * Math.PI) / 180) * Math.PI) / 180;
  const isPulled = !!pull && pull.by > Math.abs(squash);
  const foot = ((shape[Math.round(shape.length / 4)] ?? FACE / 2) * size) / FACE;
  return {
    angle: isPulled ? pull.angle : Math.PI / 2,
    goo,
    shape: scaled(rippled(shape, knocks, now), size / FACE),
    stretch: isPulled ? 1 + pull.by : 1 + squash,
    turn: lean,
    x: x + foot * Math.sin(lean),
    y: y - foot * squash - (lift * size) / FACE,
  };
};

/** How wide a face is once `lost` of its ink is gone, since areas add up and widths don't. */
export const without = (size: number, lost: number): number => size * Math.sqrt(Math.max(0, 1 - lost));

export const between = ([from, to]: [Spot, Spot], share: number): Spot => [
  mix(from[0], to[0], share),
  mix(from[1], to[1], share),
];
