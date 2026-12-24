export interface Size {
  height: number;
  width: number;
}

export interface Box {
  h: number;
  w: number;
  x: number;
  y: number;
}

export interface ChartLine extends Box {
  key: string;
}

/** How much room a column has: for a name and its icon beside the face, for the name under it, or for barely that. */
export type Density = "wide" | "close" | "tight";

export interface ChartPlaces {
  bar: number;
  /** Chief of Staff's seat, by its top left corner. */
  chief: Box;
  density: Density;
  domains: Record<string, Box>;
  /** Where the rows end, once there are more of them than the window holds and the chart scrolls. */
  end?: number;
  lines: ChartLine[];
  plus?: Box;
  /** Where a domain or a team closes when it leaves, by the place it had among the ones that stay. */
  seams: Box[];
  shape: "big" | "row" | "chip";
  teams: Record<string, Box>;
  top: number;
}

export const CHART = { chief: 40, dock: 121, gap: 8, head: 56, most: 8, plus: 72 };

export interface Frame {
  floor: number;
  mid: number;
  middle: number;
  room: number;
}

/** What is left of the window between the steps above and the prompt below. */
export const frameOf = ({ height, width }: Size): Frame => {
  const dock = height - CHART.dock;
  return { floor: dock - 15, mid: (CHART.head + dock) / 2, middle: width / 2, room: width - 48 };
};

export const keyed = (lines: Record<string, Box>): ChartLine[] =>
  Object.entries(lines).map(([key, box]) => ({ key, ...box }));

export const boxesOf = (list: { id: string }[], place: (at: number) => Box): Record<string, Box> =>
  Object.fromEntries(list.map(({ id }, at) => [id, place(at)]));

export const styleOf = ({ h, w, x, y }: Box): Record<string, string> => ({
  "--h": `${h}px`,
  "--w": `${w}px`,
  "--x": `${x}px`,
  "--y": `${y}px`,
});

// The middle of a lead's face on its card, from the card's corner, and how wide the face is there.
const FACES = {
  big: { at: 52, size: 56 },
  chip: { at: 20, size: 24 },
  row: { at: 32, size: 32 },
  under: { at: 22, size: 24 },
};

export const faceIn = (
  box: Box,
  { density, shape }: Pick<ChartPlaces, "density" | "shape">,
): { at: [x: number, y: number]; size: number } => {
  const { at, size } = FACES[shape === "row" && density !== "wide" ? "under" : shape];
  return { at: [box.x + at, box.y + at], size };
};

export const middleOf = ({ h, w, x, y }: Box): [x: number, y: number] => [x + w / 2, y + h / 2];
