import { Weekday, type RoutineTimes } from "../../../shared/types/routine.ts";

const DAYS_LOOKED = 62;
const SUNDAY = 6;

const isOn = ({ date, on }: RoutineTimes, day: Date): boolean => {
  if (!date) return !on || on.includes(Weekday[(day.getDay() + SUNDAY) % Weekday.length] ?? "sunday");
  const last = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate();
  return day.getDate() === Math.min(date, last);
};

const timesOn = (times: RoutineTimes, day: Date): number[] => {
  if (!isOn(times, day)) return [];
  const ofClock = (clock: string): number => {
    const [hour = 0, minute = 0] = clock.split(":").map(Number);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute).getTime();
  };
  return times.at.map(ofClock);
};

const dayFrom = (at: number, days: number): Date => {
  const day = new Date(at);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + days);
};

const next = (times: RoutineTimes, after = Date.now()): number | undefined => {
  for (let ahead = 0; ahead <= DAYS_LOOKED; ahead += 1) {
    const coming = timesOn(times, dayFrom(after, ahead)).filter((at) => at > after);
    if (coming.length) return Math.min(...coming);
  }
  return undefined;
};

const last = (times: RoutineTimes, until = Date.now()): number | undefined => {
  for (let ago = 0; ago <= DAYS_LOOKED; ago += 1) {
    const gone = timesOn(times, dayFrom(until, -ago)).filter((at) => at <= until);
    if (gone.length) return Math.max(...gone);
  }
  return undefined;
};

/** Read from the Mac's clock at each look, so nine in the morning stays that where the user travels. */
export const RoutineClock = { last, next };
