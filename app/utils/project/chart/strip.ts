import { CHART, frameOf, keyed, type Box, type ChartPlaces, type Density, type Size } from "./frame";

export interface StripChart {
  density: Density;
  domains: { id: string; name: string; teams: { id: string; name: string }[] }[];
  hasPlus: boolean;
  open: { domainId: string; teamId?: string };
  size: Size;
  /** How wide a name is written on a chip. */
  widthOf: (name: string) => number;
}

interface Chip {
  id: string;
  middle: number;
  w: number;
  x: number;
}

interface ChipRow {
  middle: number;
  most: number;
  needs: { id: string; w: number }[];
  /** The one that is open, which keeps its whole name however little room there is. */
  open: string;
  room: number;
  tail?: number;
}

const CHIP = { h: 40, w: 160 };
const TEAM_CHIP = { h: 32, w: 140 };
const LEAST = 64;
const STRIP = 128;

interface Hang {
  from: [x: number, y: number];
  /** The middle of each chip that hangs here, by the key its line has. */
  middles: [key: string, x: number][];
  y: number;
  prefix?: string;
}

const hung = ({ from: [x, top], middles, prefix = "", y }: Hang): Record<string, Box> => {
  const all = [...middles.map(([, middle]) => middle), x];
  const low = Math.min(...all);
  return {
    [`${prefix}trunk`]: { h: Math.max(1, y - 8 - top), w: 1, x, y: top },
    [`${prefix}across`]: { h: 1, w: Math.max(...all) - low, x: low, y: y - 8 },
    ...Object.fromEntries(middles.map(([key, middle]) => [key, { h: 8, w: 1, x: middle, y: y - 8 }])),
  };
};

// The width that a chip may take at most, so the row fits: what the short names leave goes to the long ones.
const capOf = (widths: number[], room: number): number => {
  let left = room;
  const sorted = widths.toSorted((a, b) => a - b);
  for (const [at, width] of sorted.entries()) {
    const share = left / (sorted.length - at);
    if (width > share) return share;
    left -= width;
  }
  return Infinity;
};

// Chips are one width while every name fits it, and as wide as their own names past that.
const chipsOf = ({ middle, most, needs, open, room, tail = 0 }: ChipRow): Chip[] => {
  const free = room - tail - (needs.length - 1) * CHART.gap;
  const widths = needs.map((one) => Math.max(LEAST, one.w));
  const even = Math.max(most, ...widths);
  const kept = needs.findIndex(({ id }) => id === open);
  const cap = capOf(widths.toSpliced(kept, 1), free - (widths[kept] ?? 0));
  const shares = widths.map((width, at) => (at === kept ? width : Math.min(width, cap)));
  const own = even * needs.length <= free ? widths.map(() => even) : shares;
  let used = tail - CHART.gap;
  for (const w of own) used += w + CHART.gap;
  let x = middle - used / 2;
  const chips: Chip[] = [];
  for (const [at, { id }] of needs.entries()) {
    const w = own[at] ?? LEAST;
    chips.push({ id, middle: x + w / 2, w, x });
    x += w + CHART.gap;
  }
  return chips;
};

const placed = (chips: Chip[], { h, y }: Pick<Box, "h" | "y">): Record<string, Box> =>
  Object.fromEntries(chips.map(({ id, w, x }) => [id, { h, w, x, y }]));

// While a rule is open the chart is a strip on top: the domains, then the open team's own row. The lines keep the keys and
// the order they have at rest, so each one travels with what hangs from it.
export const stripPlaces = ({ density, domains, hasPlus, open, size, widthOf }: StripChart): ChartPlaces => {
  const { middle, room } = frameOf(size);
  const tail = hasPlus && domains.length < CHART.most ? CHIP.h + CHART.gap : 0;
  const beside = density === "wide" ? 72 : 56;
  const hash = density === "tight" ? 24 : 40;
  const leads = chipsOf({
    middle,
    most: CHIP.w,
    needs: domains.map(({ id, name }) => ({ id, w: widthOf(name) + beside })),
    open: open.domainId,
    room,
    tail,
  });
  const last = leads.at(-1);
  const plus = tail && last ? { h: CHIP.h, w: CHIP.h, x: last.x + last.w + CHART.gap, y: STRIP } : undefined;
  const opened = open.teamId ? domains.find((one) => one.id === open.domainId) : undefined;
  const needs = (opened?.teams ?? []).map(({ id, name }) => ({ id, w: widthOf(name) + hash }));
  const teams = chipsOf({ middle, most: TEAM_CHIP.w, needs, open: open.teamId ?? "", room });
  const home = leads.find((one) => one.id === open.domainId)?.middle ?? middle;
  const teamY = STRIP + CHIP.h + 16;
  const middles = leads.map((one): [string, number] => [one.id, one.middle]);
  return {
    bar: STRIP - 8,
    chief: { h: CHART.chief, w: CHART.chief, x: middle - 16, y: 64 },
    density,
    domains: placed(leads, { h: CHIP.h, y: STRIP }),
    lines: keyed({
      ...hung({
        from: [middle, 96],
        middles: [...middles, ...(plus ? [["plus", plus.x + CHIP.h / 2] satisfies [string, number]] : [])],
        y: STRIP,
      }),
      ...(teams.length
        ? hung({
            from: [home, STRIP + CHIP.h],
            middles: teams.map((one) => [`team-${one.id}`, one.middle]),
            prefix: "team-",
            y: teamY,
          })
        : {}),
    }),
    ...(plus ? { plus } : {}),
    seams: [],
    shape: "chip",
    teams: placed(teams, { h: TEAM_CHIP.h, y: teamY }),
    top: CHART.head,
  };
};

export const editorPlace = (size: Size, chip: Box): Box => {
  const { floor, middle } = frameOf(size);
  const w = Math.min(1000, size.width - 48);
  const y = chip.y + chip.h + 16;
  return { h: floor - 1 - y, w, x: middle - w / 2, y };
};
