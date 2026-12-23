import { frameOf, type Box, type Size } from "./chart";
import type { Mark } from "./film/name";

type Point = [x: number, y: number];

export interface NamePlaces {
  card: Box;
  mark: Mark;
  top: number;
}

export interface CreatePlaces {
  button: number;
  chief: { at: Point; size: number };
  lead: { size: number; width: number };
  leads: Point[];
  top: number;
}

const CARD = { h: 120, open: 720, tall: 484, w: 560 };
const MARK = { corner: 20, size: 80 };
const FACES = { chief: 112, lead: 56 };
const LEAD_W = 136;
// The last screen is drawn 488 tall, 220 of it over its middle, and a low window draws it smaller under the steps.
const TALL = { all: 488, over: 220, steps: 60 };

/** The project's card, which grows down to the prompt while its rule is open, and up where a low window leaves its lines no room. */
const name = (size: Size, isOpen = false): NamePlaces => {
  const { floor, mid, middle, room } = frameOf(size);
  const rest = { h: CARD.h, w: Math.min(CARD.w, room), x: middle - Math.min(CARD.w, room) / 2, y: mid - 16 };
  const w = Math.min(CARD.open, room);
  const top = mid - 112;
  const y = Math.min(top, Math.max(TALL.steps, floor - CARD.tall));
  return {
    card: isOpen ? { h: floor - y, w, x: middle - w / 2, y } : rest,
    mark: { ...MARK, at: [rest.x + CARD.h / 2, rest.y + CARD.h / 2] },
    top,
  };
};

const create = ({ height, width }: Size, count: number): CreatePlaces => {
  const fit = Math.min(1, (height - TALL.steps - 12) / TALL.all);
  const center = Math.max(height / 2, TALL.steps + TALL.over * fit);
  const column = Math.min(LEAD_W, (width - 48) / Math.max(1, count));
  return {
    button: center + 228 * fit,
    chief: { at: [width / 2, center - 164 * fit], size: FACES.chief * fit },
    lead: { size: FACES.lead, width: column },
    leads: Array.from({ length: count }, (_, at) => [width / 2 + (at - (count - 1) / 2) * column, center + 92 * fit]),
    top: center - 68 * fit,
  };
};

/** Where Name and Create put what their films end on. */
export const ProjectScreens = { create, name };
