export type Moment = Date | number | string;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const CLOCK = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const DAY_MONTH = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

const msOf = (at?: Moment): number | undefined => {
  if (!at) return undefined;
  const ms = new Date(at).getTime();
  return Number.isNaN(ms) ? undefined : ms;
};

const clock = (at?: Moment): string => {
  const ms = msOf(at);
  return ms ? CLOCK.format(ms) : "";
};

const day = (at?: Moment): string => {
  const ms = msOf(at);
  return ms ? DAY_MONTH.format(ms) : "";
};

const isToday = (at: Moment, now: Moment = Date.now()): boolean =>
  new Date(at).toDateString() === new Date(now).toDateString();

const stamp = (at?: Moment, now: Moment = Date.now()): string => {
  const ms = msOf(at);
  if (!ms) return "";
  return isToday(ms, now) ? clock(ms) : `${day(ms)} · ${clock(ms)}`;
};

const age = (at?: Moment, now: Moment = Date.now()): string => {
  const ms = msOf(at);
  if (!ms) return "";
  const ago = Math.max(new Date(now).getTime() - ms, 0);
  if (ago < MINUTE) return "just now";
  if (ago < HOUR) return `${Math.floor(ago / MINUTE)} min ago`;
  if (ago < DAY) return `${Math.floor(ago / HOUR)} hr ago`;
  const days = Math.floor(ago / DAY);
  return days === 1 ? "1 day ago" : `${days} days ago`;
};

export const When = { age, clock, day, isToday, stamp };
