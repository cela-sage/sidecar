import { isEqual } from "es-toolkit";
import { Weekday, type Happening, type RoutineStart, type RoutineTimes } from "../types/routine.ts";
import { MessageTool } from "./conversation/message/tool.ts";
import { andList } from "./text.ts";

export interface RoutineTold {
  title: string;
  when: string;
}

interface RoutineDue extends RoutineTold {
  about: string;
  line: string;
}

const NAMED_TIMES = 3;
const LAST_DATE = 31;
const WORKDAYS: Weekday[] = Weekday.slice(0, 5);
const TOLD = /^“(.+)” starts by itself now \((.+?)\): /;
const HOW = `Do it in this turn and text the user only once you have what came of it, in one message, with none that says you start. Where nothing is new, write only “${MessageTool.DONE}”, unless what you wrote down asks for a report each time. They are not here to say yes, so ask them before you merge, send, publish or delete anything.`;

const ORDINALS = new Intl.PluralRules("en", { type: "ordinal" });
const ENDINGS: Partial<Record<Intl.LDMLPluralRule, string>> = { few: "rd", one: "st", two: "nd" };

const ordinal = (count: number): string => `${count}${ENDINGS[ORDINALS.select(count)] ?? "th"}`;

const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

const daysOf = ({ date, on = [...Weekday] }: RoutineTimes): string => {
  if (date) return `On the ${date === LAST_DATE ? "last day" : ordinal(date)} of every month`;
  const days = Weekday.filter((day) => on.includes(day));
  if (days.length === Weekday.length) return "Every day";
  return isEqual(days, WORKDAYS) ? "Every weekday" : `Every ${andList(days.map(capital))}`;
};

const clocksOf = ({ at }: RoutineTimes): string => {
  const clocks = at.toSorted();
  if (clocks.length <= NAMED_TIMES) return `at ${andList(clocks)}`;
  return `${clocks.length} times, from ${clocks[0]} to ${clocks.at(-1)}`;
};

const repoOf = (of: string): string => of.split("/").at(-1) ?? of;

const HAPPENS: Record<Happening, (of: string) => string> = {
  "check.fails": (of) => `When a check fails on main in ${repoOf(of)}`,
  "pull.opened": (of) => `When a PR opens in ${repoOf(of)}`,
  "ticket.done": () => "When a ticket is done",
};

const whenOf = (start: RoutineStart): string =>
  start.event === "time.comes" ? `${daysOf(start)} ${clocksOf(start)}` : HAPPENS[start.event](start.of);

/** The days alone, for where the time stands beside them. */
const paceOf = (start: RoutineStart): string => (start.event === "time.comes" ? daysOf(start) : whenOf(start));

const textOf = ({ about, line, title, when }: RoutineDue): string =>
  [`“${title}” starts by itself now (${when}): ${line}.`, `You wrote down: ${about}`, HOW].join("\n\n");

/** Reads the words an agent was started with, so a chat can name the job after it was removed. */
const toldOf = (words: string): RoutineTold | undefined => {
  const [, title, when] = TOLD.exec(words) ?? [];
  return title && when ? { title, when } : undefined;
};

export const RoutineWords = { paceOf, textOf, toldOf, whenOf };
