import { partition } from "es-toolkit";
import z from "zod";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { Role, TaskFile } from "../../../shared/types/workstream/state.ts";
import { Documents, type Kept } from "../../db/documents.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { isIdle } from "../conversation/turn/idle.ts";
import { TaskHistory } from "../workstream/history.ts";
import { WrapBook } from "./book.ts";

const KIND = "wrap-hold";
const EVERY_PROJECT = "*";
const APART: Role[] = ["EA", "OA"];

const Hold = z.object({
  /** Who was still awake with nothing to do once everyone had wrapped up, so anyone else awake since was woken. */
  awake: z.array(z.string()).optional(),
});
type Hold = z.infer<typeof Hold>;

const isWithin = (held: string, project?: string): boolean => held === EVERY_PROJECT || held === project;

/** Has the tickets in todo wait once everyone was asked to wrap up, in one project or in all, and says so. */
const start = (project = EVERY_PROJECT): string => {
  Documents.put({ kind: KIND, key: project, value: {} });
  return "Tickets in todo wait until someone is woken.";
};

/** Who is awake, but for Chief of Staff and the little ones, whose work says nothing about the teams. */
const awakeIn = (held: string): LiveSession[] =>
  liveSessions({ scope: "seated" }).filter(
    ({ presence, seat }) =>
      presence === "online" && seat?.role && !APART.includes(seat.role) && isWithin(held, seat.project),
  );

const isWoken = (held: string, awake: string[]): boolean =>
  awakeIn(held).some((session) => !awake.includes(session.key) || !isIdle(session));

const isAskedFor = ({ key, at }: Kept<Hold>, todo: TaskFile[]): boolean =>
  todo.some(({ slug, task }) => {
    const since = TaskHistory.movedAt(slug, "todo");
    return isWithin(key, task.project) && !!since && Date.parse(since) > at;
  });

const isOver = (hold: Kept<Hold>, todo: TaskFile[]): boolean => {
  const { awake } = hold.value;
  return !!awake && (isWoken(hold.key, awake) || isAskedFor(hold, todo));
};

const settle = ({ key, value }: Kept<Hold>): void => {
  if (value.awake || WrapBook.all().some((one) => !one.value.isAsleep)) return;
  const awake = awakeIn(key);
  if (awake.every(isIdle)) Documents.put({ kind: KIND, key, value: { awake: awake.map((session) => session.key) } });
};

/** The projects whose tickets wait, until someone there is woken or a ticket gets to todo while everyone sleeps. */
const look = (todo: TaskFile[]): ((project?: string) => boolean) => {
  const [over, held] = partition(Documents.all(KIND, Hold), (hold) => isOver(hold, todo));
  for (const { key } of over) Documents.drop(KIND, key);
  for (const hold of held) settle(hold);
  return (project) => held.some(({ key }) => isWithin(key, project));
};

export const WrapHold = { look, start };
