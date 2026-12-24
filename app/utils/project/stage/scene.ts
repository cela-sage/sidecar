import { FACE, floorOf, from, laneOf, rowOf, type Seat, type Size } from "./frame";

const CORNER = 26;
const FOLDER = { gap: 6, h: 56 };
const FOLDERS = { least: 214, under: 86 };

export interface FoldersPlaces {
  chief: Seat;
  list: { h: number; y: number };
}

/** Chief of Staff over the folders, both higher the more folders there are, and past that the list scrolls. */
export const foldersOf = (room: Size, count: number): FoldersPlaces => {
  const [middle, rest] = from(room, [0, -110]);
  const full = (count + 1) * (FOLDER.h + FOLDER.gap) - FOLDER.gap;
  const floor = floorOf(room);
  const y = Math.max(FOLDERS.least, Math.min(rest, floor - full - FOLDERS.under));
  const top = y + FOLDERS.under;
  return { chief: { at: [middle, y], size: FACE }, list: { h: Math.min(full, floor - top), y: top } };
};

/** Chief of Staff as large as everything it reads, over the prompt. */
export const readingOf = ({ height, width }: Size): Seat => ({ at: [width / 2, height * 0.665], size: 156 });

export interface CastPlaces {
  chief: Seat;
  leads: Seat[];
}

const RULED = { size: 72, y: 214 };

/** One lead alone at the top, where Chief of Staff was, with the others gone to the sides. */
export const rulesOf = (room: Size, { at, count }: { at: number; count: number }): CastPlaces => {
  const top: Seat = { at: [room.width / 2, RULED.y], size: RULED.size };
  const leads = Array.from({ length: count }, (_, one): Seat =>
    one === at ? top : { at: from(room, [(one - at) * 300, 60]), size: 58 },
  );
  return { chief: top, leads };
};

export interface VoicesPlaces extends CastPlaces {
  lane: number;
}

const TEXTS = { aside: 150, asideSize: 72, lane: 250, open: 624 };

/** The leads side by side under their first text, or the open one between the others, with all its voices over it. */
export const voicesOf = (room: Size, { count, open = -1 }: { count: number; open?: number }): VoicesPlaces => {
  if (open < 0) {
    const lane = laneOf(room, { count, most: TEXTS.lane });
    const size = Math.min(FACE, lane - 20);
    return {
      chief: { at: from(room, [0, -200]), size: 72 },
      lane,
      leads: rowOf(room, { apart: lane, count, size, y: 70 }),
    };
  }
  const lane = Math.min(TEXTS.aside, (room.width - TEXTS.open - 32) / Math.max(1, count - 1));
  const left = (TEXTS.open + lane * (count - 1)) / 2;
  const leads = Array.from({ length: count }, (_, at): Seat => {
    if (at === open) return { at: from(room, [open * lane + TEXTS.open / 2 - left, 140]), size: FACE };
    const x = at * lane + lane / 2 + (at > open ? TEXTS.open - lane : 0);
    return { at: from(room, [x - left, 140]), size: Math.min(TEXTS.asideSize, lane - 8) };
  });
  return { chief: { at: from(room, [0, -232]), size: 48 }, lane, leads };
};

export interface NamePlaces extends CastPlaces {
  mark: Seat & { corner: number };
}

/** Everyone has run together into the project's mark. */
export const nameOf = (room: Size, count: number): NamePlaces => {
  const at = from(room, [0, -40]);
  return {
    chief: { at, size: FACE },
    leads: Array.from({ length: count }, () => ({ at, size: 28 })),
    mark: { at, corner: CORNER, size: FACE },
  };
};

export const runningOf = (room: Size, count: number): CastPlaces => {
  const apart = laneOf(room, { count, most: 150 });
  return {
    chief: { at: from(room, [0, -130]), size: 112 },
    leads: rowOf(room, { apart, count, size: Math.min(64, apart - 16), y: 60 }),
  };
};
