import { clamp } from "es-toolkit";
import z from "zod";

const Point = z.tuple([z.number(), z.number()]);
/** A line goes straight to a point, or bends through one on its way to the next. */
const Step = z.union([Point, z.object({ by: Point, to: Point })]);

const Circle = z.object({ circle: Point, r: z.number().positive() });
const Box = z.object({ box: Point, to: Point, round: z.number().min(0).default(2) });
const Line = z.object({ line: z.tuple([Point, Step], Step), closed: z.boolean().default(false) });
const Dot = z.object({ dot: Point });
const Stroke = z.union([Circle, Box, Line, Dot]);

export type IconStroke = z.infer<typeof Stroke>;
type Point = z.infer<typeof Point>;
type Line = z.infer<typeof Line>;

interface Side {
  from: Point;
  to: Point;
  by?: Point;
}

interface Arc {
  centre: Point;
  isClockwise: boolean;
  isLarge: boolean;
  r: number;
}

const MIDDLE = 8;
const LIVE = 11;
const LEAST = 9;
const MOST_STROKES = 5;
const CORNER = 1;
const NEARLY = 1e-6;
const FLAT = 0.05;
const SAMPLES = 24;

const less = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const cross = (a: Point, b: Point): number => a[0] * b[1] - a[1] * b[0];
const along = ({ from, to }: Side, far: number): Point => {
  const [x, y] = less(to, from);
  const length = Math.hypot(x, y) || 1;
  return [from[0] + (x / length) * far, from[1] + (y / length) * far];
};

// The circle through three points, which says an arc without the flags a path asks for.
const arcOf = ({ from, by, to }: Side): Arc | undefined => {
  if (!by) return undefined;
  const [b, c] = [less(by, from), less(to, from)];
  const twice = 2 * cross(b, c);
  if (Math.abs(twice) < NEARLY) return undefined;
  const [bb, cc] = [b[0] ** 2 + b[1] ** 2, c[0] ** 2 + c[1] ** 2];
  const middle: Point = [(c[1] * bb - b[1] * cc) / twice, (b[0] * cc - c[0] * bb) / twice];
  return {
    centre: [from[0] + middle[0], from[1] + middle[1]],
    isClockwise: twice > 0,
    isLarge: cross(c, b) * cross(c, middle) > 0,
    r: Math.hypot(...middle),
  };
};

const sampled = (side: Side): Point[] => {
  const arc = arcOf(side);
  if (!arc) return [side.from, side.to];
  const { centre, isClockwise, r } = arc;
  const [start, end] = [side.from, side.to].map((one) => Math.atan2(one[1] - centre[1], one[0] - centre[0]));
  const full = 2 * Math.PI;
  const turn = (((end ?? 0) - (start ?? 0)) * (isClockwise ? 1 : -1) + 2 * full) % full;
  return Array.from({ length: SAMPLES + 1 }, (_, at): Point => {
    const angle = (start ?? 0) + (isClockwise ? 1 : -1) * turn * (at / SAMPLES);
    return [centre[0] + r * Math.cos(angle), centre[1] + r * Math.sin(angle)];
  });
};

const sidesOf = ({ line, closed }: Line): Side[] => {
  const [start, ...steps] = line;
  let from = start;
  const sides = steps.map((step): Side => {
    const side = Array.isArray(step) ? { from, to: step } : { ...step, from };
    from = side.to;
    return side;
  });
  const isShut = Math.hypot(...less(from, start)) < NEARLY;
  return closed && !isShut ? [...sides, { from, to: start }] : sides;
};

// Ink's slanted corners are arcs of radius 1, and a short side gives each of its corners half of itself.
const cornerOf = (side: Side, next?: Side): Side | undefined => {
  if (!next || side.by || next.by) return undefined;
  const [back, on] = [less(side.from, side.to), less(next.to, next.from)];
  const [before, after] = [Math.hypot(...back), Math.hypot(...on)];
  const turn = Math.acos(clamp((back[0] * on[0] + back[1] * on[1]) / (before * after || 1), -1, 1));
  if (turn < NEARLY || Math.PI - turn < FLAT) return undefined;
  const open = Math.tan(turn / 2);
  const far = Math.min(CORNER / open, before / 2, after / 2);
  const [from, to] = [along({ from: side.to, to: side.from }, far), along(next, far)];
  const between: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  const r = far * open;
  return { by: along({ from: side.to, to: between }, r / Math.sin(turn / 2) - r), from, to };
};

const roundedOf = (line: Line): Side[] => {
  const sides = sidesOf(line);
  if (!line.closed) return sides;
  const corners = sides.map((side, index) => cornerOf(side, sides[(index + 1) % sides.length]));
  return sides.flatMap((side, index) => {
    const [last, corner] = [corners.at(index - 1), corners[index]];
    const straight = { ...side, from: last?.to ?? side.from, to: corner?.from ?? side.to };
    return corner ? [straight, corner] : [straight];
  });
};

const reachOf = (stroke: IconStroke): Point[] => {
  if ("dot" in stroke) return [stroke.dot];
  if ("box" in stroke) return [stroke.box, stroke.to];
  if ("line" in stroke) return roundedOf(stroke).flatMap(sampled);
  const [x, y] = stroke.circle;
  return [
    [x - stroke.r, y - stroke.r],
    [x + stroke.r, y + stroke.r],
  ];
};

const boundsOf = (strokes: IconStroke[]): { height: number; middle: Point; width: number } => {
  const points = strokes.flatMap(reachOf);
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { height: bottom - top, middle: [(left + right) / 2, (top + bottom) / 2], width: right - left };
};

const half = (value: number): number => Math.round(value * 2) / 2;

// A drawing that fits is only moved, by half pixels, so its lines stay crisp, and one too large is made smaller too.
const fitted = (strokes: IconStroke[]): IconStroke[] => {
  const { height, middle, width } = boundsOf(strokes);
  const scale = Math.min(1, LIVE / Math.max(width, height, 1));
  const moved = (at: number, axis: 0 | 1): number =>
    scale < 1 ? (at - middle[axis]) * scale + MIDDLE : at + half(MIDDLE - middle[axis]);
  const put = ([x, y]: Point): Point => [moved(x, 0), moved(y, 1)];
  const step = (one: z.infer<typeof Step>): z.infer<typeof Step> =>
    Array.isArray(one) ? put(one) : { by: put(one.by), to: put(one.to) };
  return strokes.map((stroke): IconStroke => {
    if ("dot" in stroke) return { dot: put(stroke.dot) };
    if ("circle" in stroke) return { circle: put(stroke.circle), r: stroke.r * scale };
    if ("box" in stroke) return { box: put(stroke.box), round: stroke.round * scale, to: put(stroke.to) };
    const [start, second, ...rest] = stroke.line;
    return { closed: stroke.closed, line: [put(start), step(second), ...rest.map(step)] };
  });
};

const at = (...values: number[]): string => values.map((value) => String(Math.round(value * 100) / 100)).join(" ");
const bent = (r: number, { isClockwise, isLarge = false }: { isClockwise: boolean; isLarge?: boolean }): string =>
  `A${at(r, r)} 0 ${Number(isLarge)} ${Number(isClockwise)} `;

const lineOf = (stroke: Line): string => {
  const sides = roundedOf(stroke);
  const drawn = sides.map((side) => {
    const arc = arcOf(side);
    return `${arc ? bent(arc.r, arc) : "L"}${at(...side.to)}`;
  });
  return `M${at(...(sides[0]?.from ?? stroke.line[0]))}${drawn.join("")}${stroke.closed ? "z" : ""}`;
};

const boxOf = ({ box, round, to }: z.infer<typeof Box>): string => {
  const [left, right] = [Math.min(box[0], to[0]), Math.max(box[0], to[0])];
  const [top, bottom] = [Math.min(box[1], to[1]), Math.max(box[1], to[1])];
  const r = Math.min(round, (right - left) / 2, (bottom - top) / 2);
  const turn = bent(r, { isClockwise: true });
  return [
    `M${at(left + r, top)}H${at(right - r)}${turn}${at(right, top + r)}`,
    `V${at(bottom - r)}${turn}${at(right - r, bottom)}`,
    `H${at(left + r)}${turn}${at(left, bottom - r)}`,
    `V${at(top + r)}${turn}${at(left + r, top)}z`,
  ].join("");
};

const pathOf = (stroke: IconStroke): string => {
  if ("dot" in stroke) return `M${at(...stroke.dot)}h.01`;
  if ("line" in stroke) return lineOf(stroke);
  if ("box" in stroke) return boxOf(stroke);
  const { circle, r } = stroke;
  const [x, y] = circle;
  const turn = bent(r, { isClockwise: true });
  return `M${at(x + r, y)}${turn}${at(x - r, y)}${turn}${at(x + r, y)}z`;
};

/** One path, in the middle of the 16px grid and inside its live area. */
const path = (strokes: IconStroke[]): string => fitted(strokes).map(pathOf).join("");

/** The lines drawn so far, each where it was put, since what comes next still moves their middle. */
const sketch = (strokes: IconStroke[]): string => strokes.map(pathOf).join("");

/** What Ink's rules say against a drawing, in words that say how to draw it better. */
const faultsOf = (strokes: IconStroke[]): string[] => {
  const { height, width } = boundsOf(strokes);
  const lines = strokes.filter((stroke) => !("dot" in stroke)).length;
  const size = Math.round(Math.max(width, height) * 10) / 10;
  return [
    ...(lines > MOST_STROKES
      ? [`It has ${lines} strokes and may have ${MOST_STROKES}, so join some or leave them out.`]
      : []),
    ...(size < LEAST ? [`It is only ${size} across, so make it fill the ${LIVE} by ${LIVE} area.`] : []),
    ...(size > LIVE + 0.1 ? [`It is ${size} across, more than the ${LIVE} by ${LIVE} area holds.`] : []),
  ];
};

export const IconStrokes = { Stroke, faultsOf, path, sketch };
