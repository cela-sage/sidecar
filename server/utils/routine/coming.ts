import { Refusal } from "../../../lib/refusal.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { ComingUp } from "../../../shared/types/routine.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { andList } from "../../../shared/utils/text.ts";
import { Moves } from "../conversation/list/move.ts";
import { Seating } from "../team/seating.ts";
import { Waits } from "../wait/index.ts";
import { TaskFiles } from "../workstream/file.ts";
import { Routines } from "./keep.ts";

interface Held {
  id: string;
  key: string;
  project?: string;
}

const all = (): ComingUp => ({ reminders: Waits.reminders(), routines: Routines.all() });

/** Whether an agent may see a job or a reminder: its own, and what the ones it leads or works with hold. */
const viewOf = (session: string): ((held: Held) => boolean) => {
  const own = Moves.latest(session);
  const seat = Seating.of(own);
  const teams = Seated.homesOf(TaskFiles.all());
  return ({ key, project }) => {
    if (key === own) return true;
    const other: Seat | undefined = Seating.of(key);
    return !!seat && !!other && Seated.hasInView({ other: project ? { ...other, project } : other, seat, teams });
  };
};

const seenBy = (session: string): ComingUp => {
  const isSeen = viewOf(session);
  const { reminders, routines } = all();
  return { reminders: reminders.filter(isSeen), routines: routines.filter(isSeen) };
};

/** Refuses a list that names what is gone or what is none of its sender's. */
const demand = (session: string, ids: string[]): void => {
  const { reminders, routines } = seenBy(session);
  const seen = new Set([...reminders, ...routines].map(({ id }) => id));
  const missing = ids.filter((id) => !seen.has(id));
  if (missing.length) throw new Refusal(`nothing comes up as ${andList(missing)}, and \`list\` shows what does`, 2);
};

export const Coming = { all, demand, seenBy, viewOf };
