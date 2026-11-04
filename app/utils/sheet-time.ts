const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const span = (ms: number): string => {
  if (ms < MINUTE) return `${Math.max(1, Math.round(ms / 1000))} s`;
  if (ms < HOUR) return `${Math.round(ms / MINUTE)} min`;
  const minutes = Math.round((ms % HOUR) / MINUTE);
  return `${Math.floor(ms / HOUR)} h${minutes ? ` ${minutes} min` : ""}`;
};

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

const dayOf = (at: number): string => day.format(at);

export const SheetTime = { dayOf, span };
