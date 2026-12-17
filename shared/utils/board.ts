import type { DomainBoard, DomainTeam } from "../types/board.ts";

const HEAD = "The user set these on your task board from Sidecar: ";

const format = (list: string): string =>
  `${HEAD}${list}. Their mark stands, so don't change it back unless they ask. This needs no reply.`;

const isNote = (text: string): boolean => text.startsWith(HEAD);

export const BoardNote = { format, isNote };

const NO_LEAD = "The Domain Lead runs this team from the domain's board";

const teamLine = ({ verified, total, hasLead }: DomainTeam): string => {
  if (total) return `${verified} of ${total} verified`;
  return hasLead ? "no tasks yet" : "no Accountable Lead";
};

const domainMeta = ({ lists, teams }: DomainBoard): string => {
  const tasks = lists.flatMap((one) => one.tasks);
  const done = tasks.filter(({ status }) => status === "completed").length;
  const count = `${teams.length} ${teams.length === 1 ? "team" : "teams"}`;
  return tasks.length ? `${done} of ${tasks.length} done · ${count}` : count;
};

export const Boards = { NO_LEAD, domainMeta, teamLine };
