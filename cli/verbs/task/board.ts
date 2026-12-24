import z from "zod";
import type { BoardItem, DomainBoard, DomainTeam, TeamBoard, TeamTask } from "../../../shared/types/board.ts";
import { ServerCall } from "../../client.ts";
import type { Run } from "./index.ts";

const Read = z.object({
  board: z.custom<TeamBoard>().optional(),
  domain: z.custom<DomainBoard>().optional(),
  names: z.record(z.string(), z.string()),
});
const Claimed = z.object({ slug: z.string(), item: z.custom<BoardItem>() });

const NO_LEAD = "The Domain Lead runs this team from the domain's board";

const teamLine = ({ verified, total, hasLead }: DomainTeam): string => {
  if (total) return `${verified} of ${total} verified`;
  return hasLead ? "no tasks yet" : "no Accountable Lead";
};

const noteOf = (task: TeamTask, isNext: boolean): string => {
  if (task.isVerifying) return "verifying";
  if (task.status === "pending" && !task.owner) return isNext ? "next" : "free";
  return "";
};

const WORD: Record<BoardItem["status"], string> = { pending: "todo ", in_progress: "doing", completed: "done " };

const printed = (tasks: TeamTask[], names: Record<string, string>): string[] => {
  const nextId = tasks.find((one) => one.status === "pending" && !one.owner)?.id;
  return tasks.map((task) => {
    const who = task.owner ? (names[task.owner] ?? task.owner) : "";
    return [`#${task.id}`, WORD[task.status], task.subject, who, noteOf(task, task.id === nextId)]
      .filter(Boolean)
      .join("  ");
  });
};

const teamLines = ({ lead, runBy, tasks }: TeamBoard, names: Record<string, string>): string[] => {
  if (!lead) return [runBy ? `${NO_LEAD}: sidecar task ${runBy} board` : NO_LEAD];
  const verified = tasks.filter((one) => one.status === "completed").length;
  return [tasks.length ? `${verified} of ${tasks.length} verified` : "no tasks yet", ...printed(tasks, names)];
};

const domainLines = ({ lists, teams }: DomainBoard, names: Record<string, string>): string[] => [
  ...(lists.length ? [] : ["the Domain Lead has no list yet"]),
  ...lists.flatMap(({ lead, tasks }) => [
    `${names[lead] ?? lead}  ${tasks.filter((one) => one.status === "completed").length} of ${tasks.length} done`,
    ...printed(tasks, names).map((line) => `  ${line}`),
  ]),
  ...teams.map((team) => `${team.title}  #${team.slug}  ${teamLine(team)}`),
];

const linesOf = ({ board: team, domain, names }: z.infer<typeof Read>): string[] => {
  if (domain) return domainLines(domain, names);
  return team ? teamLines(team, names) : [];
};

const board = async ({ slug, values, address }: Run): Promise<number> => {
  const read = await ServerCall.onTask({
    slug,
    address,
    path: "/api/cli/board/read",
    fields: {},
    reply: Read,
  });
  if (values.json) {
    console.log(JSON.stringify(read.board ?? read.domain));
    return 0;
  }
  for (const line of linesOf(read)) console.log(line);
  return 0;
};

const claim = async ({ slug, words: [id], address }: Run): Promise<number> => {
  const { item } = await ServerCall.onTask({
    slug,
    address,
    path: "/api/cli/board/claim",
    fields: id ? { id: id.replace(/^#/, "") } : {},
    reply: Claimed,
    isOnce: true,
  });
  console.log(`claimed #${item.id} ${item.subject}`);
  return 0;
};

export const BoardVerbs = { board, claim };
