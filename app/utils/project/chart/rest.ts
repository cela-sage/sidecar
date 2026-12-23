import { boxesOf, CHART, frameOf, keyed, type ChartPlaces, type Density, type Frame, type Size } from "./frame";

export interface ChartDomain {
  id: string;
  teams: { id: string }[];
}

export interface DomainChart {
  domains: ChartDomain[];
  size: Size;
}

export interface TeamChart extends DomainChart {
  /** Holds the headline still while teams come and go under it. */
  top?: number;
}

const BIG_MOST = 5;
const CARD = { big: 237, row: 64 };
const ROW = 34;
const TIGHT_ROW = 26;
const LEAST_ROW = 22;

export interface RowPlaces {
  /** Where a team's row starts, from its card's left edge. */
  indent: number;
  /** Where the middle of its mark is, from the row's own edge. */
  mark: number;
  /** Where the line that holds the rows hangs, from the card's left edge. */
  rail: number;
}

const ROWS: Record<Density, RowPlaces> = {
  close: { indent: 27, mark: 14, rail: 22 },
  tight: { indent: 12, mark: 4, rail: 6 },
  wide: { indent: 45, mark: 14, rail: 32 },
};

export const rowsIn = (density: Density): RowPlaces => ROWS[density];

export const addKey = (domainId: string): string => `add-${domainId}`;

const densityOf = (column: number): Density => {
  if (column > 240) return "wide";
  return column >= 146 ? "close" : "tight";
};

const canBeBig = (count: number, { floor, mid, room }: Frame): boolean =>
  count <= BIG_MOST && (room - CHART.plus) / count >= 200 && mid - 224 >= CHART.head + 8 && floor > 0;

const topOf = (size: Size, tall: number): number => Math.max(CHART.head + 16, frameOf(size).mid - tall / 2);

export const domainPlaces = ({ domains, size }: DomainChart): ChartPlaces => {
  const frame = frameOf(size);
  const count = domains.length;
  const isBig = canBeBig(Math.max(1, count), frame);
  const hasPlus = count < CHART.most;
  const tail = hasPlus ? CHART.plus : 0;
  const column = Math.floor(Math.min(isBig ? 272 : 216, (frame.room - tail) / Math.max(1, count)));
  const h = isBig ? CARD.big : CARD.row;
  const left = (size.width - count * column - tail) / 2;
  const top = topOf(size, 212 + h);
  const bar = top + 188;
  const y = bar + 24;
  const first = count ? left + column / 2 : left + 36;
  const last = hasPlus ? left + count * column + 36 : left + (count - 0.5) * column;
  return {
    bar,
    chief: { h: CHART.chief, w: CHART.chief, x: frame.middle - CHART.chief / 2, y: top + 88 },
    density: isBig ? "wide" : densityOf(column),
    domains: boxesOf(domains, (at) => ({ h, w: column - 16, x: left + at * column + 8, y })),
    lines: keyed({
      trunk: { h: 24, w: 1, x: frame.middle, y: bar - 24 },
      across: { h: 1, w: Math.max(1, last - first), x: first, y: bar },
      ...boxesOf(domains, (at) => ({ h: 20, w: 1, x: left + (at + 0.5) * column, y: bar })),
      ...(hasPlus ? { plus: { h: 20, w: 1, x: last, y: bar } } : {}),
    }),
    ...(hasPlus ? { plus: { h, w: CHART.plus - 16, x: left + count * column + 8, y } } : {}),
    seams: Array.from({ length: count + 1 }, (_, at) => ({ h, w: 0, x: left + at * column, y })),
    shape: isBig ? "big" : "row",
    teams: {},
    top,
  };
};

const mostRows = (domains: ChartDomain[]): number => Math.max(1, ...domains.map((one) => one.teams.length + 1));

// A window too low for every team takes the headline out, so the chart starts under the steps.
export const teamsTop = ({ domains, size }: DomainChart): number => {
  const rows = mostRows(domains);
  const top = topOf(size, 282 + rows * ROW);
  return frameOf(size).floor - (top + 284) < rows * TIGHT_ROW ? CHART.head - 72 : top;
};

export const teamPlaces = ({ domains, size, top: held }: TeamChart): ChartPlaces => {
  const { floor, middle, room } = frameOf(size);
  const count = Math.max(1, domains.length);
  const column = Math.floor(Math.min(272, room / count));
  const left = (size.width - count * column) / 2;
  const top = held ?? teamsTop({ domains, size });
  const bar = top + 188;
  const y = bar + 96;
  const fit = (floor - y) / mostRows(domains);
  const step = Math.max(LEAST_ROW, Math.min(ROW, fit));
  const density = densityOf(column);
  const { indent, rail } = ROWS[density];
  const x = (at: number): number => left + at * column + 8;
  const rows = domains.flatMap(({ id, teams }, at) =>
    [...teams, { id: addKey(id) }].map((team, row) => [
      team.id,
      { h: step - 2, w: column - 16 - indent, x: x(at) + indent, y: y + step * row },
    ]),
  );
  return {
    bar,
    chief: { h: CHART.chief, w: CHART.chief, x: middle - CHART.chief / 2, y: top + 88 },
    density,
    domains: boxesOf(domains, (at) => ({ h: CARD.row, w: column - 16, x: x(at), y: bar + 24 })),
    ...(fit < LEAST_ROW ? { end: y + (mostRows(domains) + 1) * step } : {}),
    lines: keyed({
      trunk: { h: 24, w: 1, x: middle, y: bar - 24 },
      across: { h: 1, w: Math.max(1, (count - 1) * column), x: left + column / 2, y: bar },
      ...boxesOf(domains, (at) => ({ h: 20, w: 1, x: left + (at + 0.5) * column, y: bar })),
      ...Object.fromEntries(
        domains.map(({ id, teams }, at) => [
          `rail-${id}`,
          { h: (teams.length + 1) * step - 2, w: 1, x: x(at) + rail, y },
        ]),
      ),
    }),
    seams: Array.from({ length: count + 1 }, (_, at) => ({ h: CARD.row, w: 0, x: left + at * column, y: bar + 24 })),
    shape: "row",
    teams: Object.fromEntries(rows),
    top,
  };
};

/** Where the headline of Reading sits, so the one of Domains takes its place. */
export const readingTop = (size: Size): number => topOf(size, 212 + CARD.big);
