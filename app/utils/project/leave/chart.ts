import { route } from "@cela/design/film";
import type { Point, Route, Who } from "@cela/design/film";
import { clip } from "~~/shared/utils/text";

/** Where a face sits in the sidebar, in the window's pixels. */
export interface LeaveSeat {
  at: Point;
  /** False where its row is folded away or scrolled out of view, so it shows up only as it jumps. */
  isSeen: boolean;
  size: number;
}

export interface Leaver {
  key: string;
  seat: LeaveSeat;
  who: Who;
}

export interface LeaveColumn {
  name: string;
  /** The first one heads it. */
  people: Leaver[];
}

export interface ChartSpot {
  at: Point;
  isHead: boolean;
  /** Up the lines, into Chief of Staff. */
  route: Route;
  size: number;
  /** The line that holds it, from above. */
  wire: Point[];
}

export interface ChartColumn {
  label: { at: Point; text: string };
  spots: ChartSpot[];
}

export interface LeaveChart {
  chief: { at: Point; size: number };
  columns: ChartColumn[];
}

const LEAD = 96;
const TEAM_SIZES = [54, 46, 38, 30];
const LETTER = 8.2;
const BEND = 12;
const NEAR = 0.5;

const apart = (points: Point[]): Point[] =>
  points.filter(([x, y], at) => {
    const before = points[at - 1];
    return !before || Math.hypot(x - before[0], y - before[1]) > NEAR;
  });

/** The organization as the first run draws it, with room for as many as there are. */
export const leaveChart = (
  columns: LeaveColumn[],
  { height, width }: { height: number; width: number },
): LeaveChart => {
  const y = (value: number): number => (value * height) / 900;
  const middle = width / 2;
  const chief = { at: [middle, y(214)] as const, size: 112 };
  const spread = Math.min(356, (width - 120) / Math.max(1, columns.length));
  const head = { bar: y(322), size: Math.min(LEAD, spread * 0.6), y: y(438) };
  const team = { bar: y(562), y: y(630) };
  const room = columns.length > 1 ? spread - 16 : width - 240;
  const most = Math.max(0, ...columns.map(({ people }) => people.length - 1));
  const inRow = (size: number): number => Math.max(1, Math.floor(room / (size * 1.55)));
  const fits = (size: number): boolean =>
    team.y + (Math.ceil(most / inRow(size)) - 0.5) * size * 1.55 < height - size * 0.6;
  const size = TEAM_SIZES.find(fits) ?? TEAM_SIZES.at(-1) ?? 30;
  const per = inRow(size);

  const columnOf = ({ name, people }: LeaveColumn, index: number): ChartColumn => {
    const x = middle + (index - (columns.length - 1) / 2) * spread;
    const members = people.length - 1;
    const foot = head.y + head.size / 2 + 38;
    const home: Point = [x, head.y];
    const up: Point[] = [home, [x, head.bar], [middle, head.bar], chief.at];
    const spots = people.map((_, at): ChartSpot => {
      if (!at) {
        const wire: Point[] = [
          [middle, chief.at[1] + chief.size / 2],
          [middle, head.bar],
          [x, head.bar],
          [x, head.y - head.size / 2 - 8],
        ];
        return { at: home, isHead: true, route: route(apart(up), BEND), size: head.size, wire: apart(wire) };
      }
      const [column, row] = [(at - 1) % per, Math.floor((at - 1) / per)];
      const seatX = x + (column - (Math.min(per, members) - 1) / 2) * size * 1.55;
      const seat: Point = [seatX, team.y + row * size * 1.55];
      const wire: Point[] = [
        [x, foot],
        [x, team.bar],
        [seatX, team.bar],
        [seatX, seat[1] - size / 2 - 6],
      ];
      const way = apart([seat, [seatX, team.bar], [x, team.bar], ...up]);
      return { at: seat, isHead: false, route: route(way, BEND), size, wire: apart(wire) };
    });
    return {
      label: { at: [x, head.y + head.size / 2 + 26], text: clip(name, Math.max(4, Math.floor(spread / LETTER))) },
      spots,
    };
  };
  return { chief, columns: columns.map(columnOf) };
};
