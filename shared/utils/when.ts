import { plural } from "./text.ts";

export type Moment = Date | number | string;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const CLOCK = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
const DAY_MONTH = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const LONG_WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "long" });
const LONG_DAY_MONTH = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });
const FULL = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeStyle: "short" });
const ISO_DAY = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short" });
const ISO_SECOND = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "medium" });

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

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

const named = (at: Moment, now: Moment = Date.now()): string => {
  if (isToday(at, now)) return "Today";
  return isToday(at, new Date(now).getTime() - DAY) ? "Yesterday" : day(at);
};

const stamp = (at?: Moment, now: Moment = Date.now()): string => {
  const ms = msOf(at);
  if (!ms) return "";
  return isToday(ms, now) ? clock(ms) : `${day(ms)} · ${clock(ms)}`;
};

const brief = (at?: Moment, now: Moment = Date.now()): string => {
  const ms = msOf(at);
  if (!ms) return "";
  if (isToday(ms, now)) return typeof at === "string" && DATE_ONLY.test(at) ? "Today" : clock(ms);
  return new Date(now).getTime() - ms < 6 * DAY ? WEEKDAY.format(ms) : day(ms);
};

const coming = (at?: Moment, now: Moment = Date.now()): string => {
  const ms = msOf(at);
  if (!ms) return "";
  if (isToday(ms, now)) return clock(ms);
  return ms - new Date(now).getTime() < 6 * DAY ? `${WEEKDAY.format(ms)} ${clock(ms)}` : day(ms);
};

/** The day of something still to come, as a heading over it. */
const ahead = (at: Moment, now: Moment = Date.now()): string => {
  if (isToday(at, now)) return "Today";
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (isToday(at, tomorrow)) return "Tomorrow";
  const days = (new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY;
  return days < 6.5 ? LONG_WEEKDAY.format(new Date(at)) : LONG_DAY_MONTH.format(new Date(at));
};

const age = (at?: Moment, now: Moment = Date.now()): string => {
  const ms = msOf(at);
  if (!ms) return "";
  const ago = Math.max(new Date(now).getTime() - ms, 0);
  if (ago < MINUTE) return "just now";
  if (ago < HOUR) return `${Math.floor(ago / MINUTE)} min ago`;
  if (ago < DAY) return `${Math.floor(ago / HOUR)} hr ago`;
  return `${plural(Math.floor(ago / DAY), "day")} ago`;
};

const full = (at: Moment = Date.now()): string => `${FULL.format(new Date(at))} (${FULL.resolvedOptions().timeZone})`;

const isoDay = (at: Moment = Date.now()): string => ISO_DAY.format(new Date(at));

const file = (at: Moment = Date.now()): string => ISO_SECOND.format(new Date(at)).replace(/[ :]/g, "-");

// How long work has run, with no seconds past the first minute, so a running line does not tick.
const elapsed = (ms: number): string => {
  if (ms < MINUTE) return `${Math.max(1, Math.floor(ms / 1000))} s`;
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)} min`;
  const minutes = Math.floor((ms % HOUR) / MINUTE);
  return `${Math.floor(ms / HOUR)} hr${minutes ? ` ${minutes} min` : ""}`;
};

const timer = (ms: number): string => {
  const seconds = Math.max(1, Math.round(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes}m ${String(seconds % 60).padStart(2, "0")}s` : `${seconds}s`;
};

const span = (ms: number): string => {
  const units = { day: DAY, hour: HOUR, minute: MINUTE };
  const [unit, size] = Object.entries(units).find(([, one]) => ms >= one) ?? ["minute", MINUTE];
  const count = Math.max(1, Math.floor(ms / size));
  return plural(count, unit);
};

export const When = {
  age,
  ahead,
  brief,
  clock,
  coming,
  day,
  elapsed,
  file,
  full,
  isToday,
  isoDay,
  named,
  span,
  stamp,
  timer,
};
