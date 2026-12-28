import type { Point } from "@cela/design/film";
import { clamp } from "es-toolkit";
import { from, laneOf, rowOf, type Room, type Seat } from "./frame";

export interface ChartLead {
  id: string;
  note: string;
  teams: { id: string }[];
}

export interface ChartAsk {
  leads: ChartLead[];
  room: Room;
  said: number;
  isBare?: boolean;
  linesOf: (note: string, width: number) => number;
}

export interface ChartPlaces {
  bar: number;
  chief: Seat;
  drops: Point[];
  lane: number;
  leads: Seat[];
  pill: number;
  reach: number;
  scale: number;
  step: number;
  teams: number;
}

const LANE = 250;
const CHIEF = { line: 36, size: 72, top: 190, under: 46 };
const LEAD = { beside: 24, over: 118, size: 86 };
const COVERS = { line: 22, most: 2, side: 18 };
const NAMED = 108;
const HANG = 22;
const STEP = { least: 38, most: 46 };
const PILL_APART = 8;
const SCALE_LEAST = 0.85;
const SINK = 30;

export const chartOf = ({ isBare = false, leads, linesOf, room, said }: ChartAsk): ChartPlaces => {
  const lane = laneOf(room, { count: leads.length, most: LANE });
  const lines = Math.max(1, ...leads.map(({ note }) => Math.min(COVERS.most, linesOf(note, lane - COVERS.side))));
  const teams = NAMED + COVERS.line * lines + HANG;
  const rows = Math.max(1, ...leads.map((one) => one.teams.length));
  const [, middle] = from(room, [0, 0]);
  const top = CHIEF.top + CHIEF.line * (said - 1) + CHIEF.under;
  const left = room.floor - top;
  const step = clamp((left - LEAD.over - teams + PILL_APART) / rows, STEP.least, STEP.most);
  const under = teams + rows * step - PILL_APART;
  const scale = clamp(left / (LEAD.over + under), SCALE_LEAST, 1);
  const highest = top + LEAD.over * scale;
  const hung = clamp(room.floor - under * scale, highest, Math.max(highest, middle + 14));
  const y = hung + (isBare ? SINK : 0);
  const bar = y - LEAD.size * scale;
  const size = Math.min(LEAD.size, lane - LEAD.beside) * scale;
  const seats = rowOf(room, { apart: lane, count: leads.length, size, y: y - middle });
  return {
    bar,
    chief: { at: [room.width / 2, y - LEAD.over * scale - CHIEF.under], size: CHIEF.size },
    drops: seats.map(({ at: [x] }): Point => [x, bar]),
    lane,
    leads: seats,
    pill: step - PILL_APART,
    reach: (room.floor - hung) / scale - teams,
    scale,
    step,
    teams,
  };
};

// A list that scrolls ends halfway through a team, or it would look whole when it stops between two.
export const listOf = (
  { pill, reach, step }: ChartPlaces,
  teams: { id: string }[],
): { height: number; isLong: boolean } => {
  const whole = (teams.length - 1) * step + pill;
  if (whole <= Math.ceil(reach)) return { height: whole, isLong: false };
  const rows = Math.max(1, Math.floor(reach / step - 0.5)) + 0.5;
  return { height: Math.min(reach, rows * step), isLong: true };
};
