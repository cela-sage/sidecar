import type { Point } from "@cela/design/film";

export interface Size {
  height: number;
  width: number;
}

/** Where a face stands, by its middle, and how wide it is drawn. */
export interface Seat {
  at: Point;
  size: number;
}

export const FACE = 96;

// Everything is drawn for a window this large, and a smaller one draws all of it smaller.
const LEAST: Size = { height: 780, width: 920 };
const PROMPT = 64;
const REPLIES = 50;
const APART = 16;

export const fitOf = ({ height, width }: Size): number => Math.min(1, height / LEAST.height, width / LEAST.width);

export const roomOf = (size: Size): Size => {
  const fit = fitOf(size);
  return { height: size.height / fit, width: size.width / fit };
};

/** The lowest that anything stands, over the prompt and the replies on it. */
export const floorOf = ({ height }: Size): number => height - PROMPT - REPLIES - APART;

/** A point by how far it is from the stage's own middle, which sits a little over the window's. */
export const from = ({ height, width }: Size, [x, y]: Point): Point => [width / 2 + x, height / 2 - 30 + y];

export interface Row {
  apart: number;
  count: number;
  size: number;
  y: number;
}

export const rowOf = (room: Size, { apart, count, size, y }: Row): Seat[] =>
  Array.from({ length: count }, (_, at) => ({ at: from(room, [(at - (count - 1) / 2) * apart, y]), size }));

export const laneOf = ({ width }: Size, { count, most }: { count: number; most: number }): number =>
  Math.min(most, (width - 32) / Math.max(1, count));
