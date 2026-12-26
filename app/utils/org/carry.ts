import { minBy, sumBy } from "es-toolkit";

export interface CarryBlock {
  closed: number;
  height: number;
  top: number;
}

export interface CarryList {
  blocks: CarryBlock[];
  from: number;
  isClosing: boolean;
}

export interface CarryPull {
  grabbed: number;
  hand: number;
  list: CarryList;
  places: number[];
  slid: number;
  view: { bottom: number; top: number };
}

export interface CarryMove {
  from: number;
  to: number;
}

interface Stacking {
  sizeOf: (one: CarryBlock) => number;
  start: number;
  to: number;
}

const EDGE_PX = 48;
const EDGE_PACE = 5;

const GIVES_PX = 14;
const GIVES_OVER_PX = 40;

const lostOf = (blocks: CarryBlock[]): number => sumBy(blocks, ({ closed, height }) => height - closed);

const moved = <T>(items: T[], { from, to }: CarryMove): T[] =>
  items.toSpliced(from, 1).toSpliced(to, 0, ...items.slice(from, from + 1));

const shiftOf = ({ blocks, from, isClosing }: CarryList): number => (isClosing ? lostOf(blocks.slice(0, from)) : 0);

const tailOf = (list: CarryList): number => (list.isClosing ? shiftOf(list) - lostOf(list.blocks) : 0);

const stacked = ({ blocks, from }: CarryList, { sizeOf, start, to }: Stacking): number[] => {
  const tops = blocks.map(() => start);
  let top = start;
  for (const at of moved([...blocks.keys()], { from, to })) {
    const one = blocks[at];
    if (!one) continue;
    tops[at] = top;
    top += sizeOf(one);
  }
  return tops;
};

const startOf = ({ blocks: [first] }: CarryList): number => first?.top ?? 0;

const during = (list: CarryList, to: number): number[] =>
  stacked(list, {
    sizeOf: ({ closed, height }) => (list.isClosing ? closed : height),
    start: startOf(list) + shiftOf(list),
    to,
  });

const after = (list: CarryList, to: number): number[] =>
  stacked(list, { sizeOf: ({ height }) => height, start: startOf(list), to });

const places = (list: CarryList): number[] => list.blocks.map((_, to) => during(list, to)[list.from] ?? 0);

const nearest = (tops: number[], top: number): number =>
  minBy([...tops.keys()], (at) => Math.abs((tops[at] ?? 0) - top)) ?? 0;

const pull = ({ grabbed, hand, list, places: tops, slid, view }: CarryPull): number => {
  const above = Math.min(view.top + EDGE_PX, grabbed);
  const below = Math.max(view.bottom - EDGE_PX, grabbed);
  const last = (tops.at(-1) ?? 0) + (list.blocks[list.from]?.closed ?? 0);
  if (hand < above && (tops.at(0) ?? 0) - slid < above) return (hand - above) / EDGE_PACE;
  return hand > below && last - slid > below ? (hand - below) / EDGE_PACE : 0;
};

const givenOf = (past: number): number => GIVES_PX * (1 - 1 / (past / GIVES_OVER_PX + 1));

const within = (tops: number[], top: number): number => {
  const [first, last] = [tops.at(0) ?? top, tops.at(-1) ?? top];
  if (top < first) return first - givenOf(first - top);
  return top > last ? last + givenOf(top - last) : top;
};

export const Carry = { after, during, moved, nearest, places, pull, shiftOf, tailOf, within };
