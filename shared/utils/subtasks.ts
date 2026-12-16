import type { TeamTask } from "../types/board.ts";

const STAMP = /^(?:#\d+\s+)?(?:\[[A-Z]+\]\s+)?/;

// A lead names the ticket at the start of each task it writes for it, which is the only link between the two.
const of = (tasks: TeamTask[], slug: string): TeamTask[] => {
  const mark = `${slug}:`;
  return tasks.flatMap((one) => {
    const subject = one.subject.replace(STAMP, "");
    return subject.toLowerCase().startsWith(mark) ? [{ ...one, subject: subject.slice(mark.length).trim() }] : [];
  });
};

export const Subtasks = { of };
