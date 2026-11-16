import { dirname, join } from "node:path";
import * as Events from "../../db/events.ts";
import type { Topic } from "../../../shared/types/events.ts";
import type { LiveSession } from "../../../shared/types/session.ts";
import { Priority, type TaskFile } from "../../../shared/types/task.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { isIdle } from "../sessions/idle.ts";
import { deliver } from "../sessions/inbox.ts";
import { liveSessions } from "../sessions/index.ts";
import { TeamBoards } from "../sessions/team-boards.ts";
import { TaskFiles } from "../tasks/file.ts";
import { TaskHistory } from "../tasks/history.ts";
import { TaskLane } from "../tasks/lane.ts";
import { Reviews } from "./review.ts";

const TOPICS: Topic[] = ["task.changed", "conversation.changed"];
const RETRY_MS = 60_000;

const tried = new Map<string, number>();
let offset: number | undefined;
let isSweeping = false;

const rankOf = ({ task }: TaskFile): number => {
  const at = task.priority ? Priority.indexOf(task.priority) : -1;
  return at < 0 ? Priority.length : at;
};

const sinceOf = ({ slug }: TaskFile): string =>
  TaskHistory.read(slug).findLast((entry) => entry.kind === "state" && entry.move.now === "todo")?.at ?? "";

const queueOf = (tickets: TaskFile[]): TaskFile[] =>
  tickets
    .filter(({ task }) => task.state === "todo")
    .map((file) => ({ file, rank: rankOf(file), since: sinceOf(file) }))
    .sort((a, b) => a.rank - b.rank || a.since.localeCompare(b.since))
    .map(({ file }) => file);

const sentBackOf = (slug: string): string | undefined => {
  const last = TaskHistory.read(slug).findLast((entry) => entry.kind === "review");
  if (last?.kind !== "review" || last.verdict !== "back") return undefined;
  return `It came back from its ${Reviews.STEP_NAME[last.step]} step with this note: "${last.note ?? ""}". Fix what the note says, then write the handoff again so it says what changed.`;
};

const briefOf = ({ slug, title, path }: TaskFile): string => {
  const back = sentBackOf(slug);
  return [
    `Take the ticket ${slug} from todo: "${title}". Its description is ${path}.`,
    ...(back ? [back] : []),
    `Split it into tasks on your board and start each subject with "${slug}: ", so the ticket shows them as its subtasks.`,
    `When the work is done, write what you built, how to check it and what is left to ${join(dirname(path), `${Workstreams.handoffOf(slug)}.md`)}, then run: sidecar task ${slug} done`,
  ].join(" ");
};

const isFree = (lead: LiveSession): boolean => lead.presence !== "online" || isIdle(lead);

export interface HandOptions {
  team: TaskFile;
  files: TaskFile[];
  sessions: LiveSession[];
}

// The lead hears the brief before the ticket moves, so a brief that never lands leaves the ticket in todo for the next sweep.
const hand = async ({ team, files, sessions }: HandOptions): Promise<void> => {
  const tickets = files.filter(({ task }) => Workstreams.isTicket(task) && task.team === team.slug);
  if (tickets.some(({ task }) => task.state === "running")) return;
  const [next] = queueOf(tickets);
  const lead = TeamBoards.leadOf(team.slug, sessions);
  if (!next || !lead || !isFree(lead) || Date.now() - (tried.get(next.slug) ?? 0) < RETRY_MS) return;
  tried.set(next.slug, Date.now());
  const sent = await deliver({ key: lead.key, text: briefOf(next) });
  if (!sent.delivered) return;
  tried.delete(next.slug);
  TaskLane.state({
    given: next.slug,
    caller: { who: "AL", key: lead.key, ...(lead.name ? { from: lead.name } : {}) },
    state: "running",
  });
};

const handAll = async (): Promise<void> => {
  const files = TaskFiles.all();
  const sessions = liveSessions();
  const teams = files.filter(({ task }) => Workstreams.isTeam(task) && !Workstreams.isArchived(task.state));
  for (const team of teams)
    await hand({ team, files, sessions }).catch((error: unknown) =>
      console.error(`[dispatch] ${team.slug} could not take its next ticket`, error),
    );
};

const sweep = async (): Promise<void> => {
  if (isSweeping) return;
  const isFirst = !offset;
  const slice = Events.read((offset ??= Events.end()), TOPICS);
  offset = slice.offset;
  if (!isFirst && !slice.events.length) return;
  isSweeping = true;
  await handAll().finally(() => (isSweeping = false));
};

export const TicketDispatch = { sweep };
