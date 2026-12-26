import type { Point } from "@cela/design/film";
import { floorOf, from, laneOf, rowOf, type Seat, type Size } from "./frame";

export interface ChartLead {
  id: string;
  note: string;
  teams: { id: string }[];
}

export interface ChartAsk {
  leads: ChartLead[];
  room: Size;
  isBare?: boolean;
  linesOf: (note: string, width: number) => number;
}

export interface ChartPlaces {
  bar: number;
  chief: Seat;
  drops: Point[];
  lane: number;
  leads: Seat[];
  most: number;
  pill: number;
  step: number;
  teams: number;
}

const LANE = 250;
const CHIEF = { over: 164, size: 72, top: 190 };
const LEAD = { beside: 24, size: 86 };
const COVERS = { line: 22, most: 2, side: 18 };
const NAMED = 108;
const HANG = 22;
const STEP = { least: 38, most: 46 };
const PILL_APART = 8;
const SINK = 30;

export const chartOf = ({ isBare = false, leads, linesOf, room }: ChartAsk): ChartPlaces => {
  const lane = laneOf(room, { count: leads.length, most: LANE });
  const lines = Math.max(1, ...leads.map(({ note }) => Math.min(COVERS.most, linesOf(note, lane - COVERS.side))));
  const teams = NAMED + COVERS.line * lines + HANG;
  const rows = Math.max(1, ...leads.map((one) => one.teams.length));
  const floor = floorOf(room);
  const [, middle] = from(room, [0, 0]);
  const hung = Math.max(CHIEF.top + CHIEF.over, Math.min(middle + 14, floor - teams - rows * STEP.most));
  const left = floor - hung - teams;
  const y = hung + (isBare ? SINK : 0);
  const step = Math.max(STEP.least, Math.min(STEP.most, left / rows));
  const size = Math.min(LEAD.size, lane - LEAD.beside);
  const seats = rowOf(room, { apart: lane, count: leads.length, size, y: y - middle });
  return {
    bar: y - LEAD.size,
    chief: { at: [room.width / 2, y - CHIEF.over], size: CHIEF.size },
    drops: seats.map(({ at: [x] }): Point => [x, y - LEAD.size]),
    lane,
    leads: seats,
    most: Math.max(1, Math.floor(left / step)),
    pill: step - PILL_APART,
    step,
    teams,
  };
};
