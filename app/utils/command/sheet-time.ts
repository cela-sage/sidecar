import { When } from "../../../shared/utils/when.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const span = (ms: number): string => {
  if (ms < MINUTE) return `${Math.max(1, Math.round(ms / 1000))} s`;
  if (ms < HOUR) return `${Math.round(ms / MINUTE)} min`;
  const minutes = Math.round((ms % HOUR) / MINUTE);
  return `${Math.floor(ms / HOUR)} h${minutes ? ` ${minutes} min` : ""}`;
};

export const SheetTime = { dayOf: When.day, span };
