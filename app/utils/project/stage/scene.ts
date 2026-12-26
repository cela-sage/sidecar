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
  /** Where the Project Lead stands, once there is one. */
  own?: Seat;
}

const RULED = { size: 72, y: 224 };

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

const TEXTS = { lane: 250, size: FACE, y: 78 };
const OPEN = { lane: 196, size: 72, y: 148 };

/** The leads side by side under their first text, or closer together with all the voices of the open one over it. */
export const voicesOf = (room: Size, { count, open = -1 }: { count: number; open?: number }): VoicesPlaces => {
  const isOpen = open >= 0;
  const { lane: most, size, y } = isOpen ? OPEN : TEXTS;
  const lane = laneOf(room, { count, most });
  const row = rowOf(room, { apart: lane, count, size: Math.min(size, lane - 20), y });
  return {
    chief: isOpen ? { at: from(room, [0, -243]), size: 48 } : { at: from(room, [0, -200]), size: 72 },
    lane,
    leads: row.map((seat, at) => (at === open ? { ...seat, size: FACE } : seat)),
  };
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

const LED = { chief: { size: 72, y: -152 }, leads: 180, own: { size: 104, y: -10 } };

/** Chief of Staff over the leads, who all make room between them for the Project Lead. */
export const runningOf = (room: Size, { count, isLed = false }: { count: number; isLed?: boolean }): CastPlaces => {
  const apart = laneOf(room, { count, most: 150 });
  const leads = { apart, count, size: Math.min(64, apart - 16) };
  if (!isLed) return { chief: { at: from(room, [0, -130]), size: 112 }, leads: rowOf(room, { ...leads, y: 60 }) };
  return {
    chief: { at: from(room, [0, LED.chief.y]), size: LED.chief.size },
    leads: rowOf(room, { ...leads, y: LED.leads }),
    own: { at: from(room, [0, LED.own.y]), size: LED.own.size },
  };
};
