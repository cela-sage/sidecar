import type { TeamTask } from "../types/board.ts";

const STAMP = /^(?:#\d+\s+)?(?:\[[A-Z]+\]\s+)?/;
const TICKET = /^([a-z0-9][a-z0-9-]*):/i;

// A lead names the ticket at the start of each task it writes for it, which is the only link between the two.
const of = (tasks: TeamTask[], slug: string): TeamTask[] => {
  const mark = `${slug}:`;
  return tasks.flatMap((one) => {
    const subject = one.subject.replace(STAMP, "");
    return subject.toLowerCase().startsWith(mark) ? [{ ...one, subject: subject.slice(mark.length).trim() }] : [];
  });
};

const ticketOf = ({ subject }: Pick<TeamTask, "subject">): string | undefined =>
  TICKET.exec(subject.replace(STAMP, ""))?.[1]?.toLowerCase();

export const Subtasks = { of, ticketOf };
