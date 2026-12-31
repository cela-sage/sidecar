import { uniqBy } from "es-toolkit";
import { SidecarConfig } from "../../../../lib/config.ts";
import { Env } from "../../../../lib/env.ts";
import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";
import { TicketCards } from "../../../../shared/utils/ticket/card.ts";
import { TicketOwner } from "../../../../shared/utils/ticket/owner.ts";
import { StillCard } from "../../../../shared/utils/ticket/still.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { liveSessions } from "../../conversation/list/index.ts";
import { entryOf } from "../../conversation/list/registry.ts";
import { deliver } from "../../conversation/reach/inbox.ts";
import { isIdle } from "../../conversation/turn/idle.ts";
import { Alarms } from "../../event/alarm.ts";
import { EventSweep } from "../../event/index.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { TaskHistory } from "../../workstream/history.ts";
import { ParentSweep } from "../parents.ts";
import { TicketTasks } from "./tasks.ts";

const TOPIC = "ticket.still";

const told = new Map<string, number>();

const movedAt = (slug: string): number => {
  const startedAt = Date.parse(TaskHistory.movedAt(slug, "running") ?? "") || 0;
  return Math.max(TicketTasks.writtenAt(slug), startedAt);
};

// An agent that just woke has not had the time to bring its card up to date by itself.
const isDeep = (session: LiveSession): boolean => {
  const { key, presence, status } = session;
  const isWorking = presence === "online" && status !== "waiting" && !isIdle(session);
  return isWorking && Date.now() - (entryOf(key)?.statusUpdatedAt ?? 0) >= Env.ticket.turnMs;
};

const workerOn = ({ slug, task }: TaskFile, sessions: LiveSession[]): LiveSession | undefined => {
  const { by, tasks } = TicketTasks.of(slug);
  const keys = [by, ...TicketCards.inState(tasks, "now").map(({ who }) => who)];
  const own = keys.flatMap((key) => sessions.find((one) => one.key === key) ?? []);
  return uniqBy(
    [...own, TicketOwner.of(task, sessions)].flatMap((one) => one ?? []),
    ({ key }) => key,
  ).find(isDeep);
};

const look = async (file: TaskFile, sessions: LiveSession[]): Promise<void> => {
  const { slug } = file;
  const at = movedAt(slug);
  const due = at + Env.ticket.stillMs;
  if (due > Date.now()) return Alarms.set({ topic: TOPIC, key: slug, data: { slug }, at: due });
  if (told.get(slug) === at) return;
  const worker = workerOn(file, sessions);
  if (!worker) return;
  const text = StillCard.textOf({
    isEmpty: !TicketTasks.of(slug).tasks.length,
    slug,
    stillMs: Env.ticket.stillMs,
    user: SidecarConfig.user(),
  });
  const { delivered } = await deliver({ key: worker.key, text, canWake: false });
  if (delivered) told.set(slug, at);
};

const lookAll = async (): Promise<void> => {
  const files = TaskFiles.all();
  const parents = ParentSweep.parentsOf(files);
  const sessions = liveSessions({ scope: "live" });
  const running = files.filter(
    ({ slug, task }) => Workstreams.isTicket(task) && task.state === "running" && !parents.has(slug),
  );
  for (const file of running) await look(file, sessions);
};

const sweep = EventSweep.of({
  topics: ["task.changed", "ticket.tasks", TOPIC, "conversation.changed"],
  run: lookAll,
  failure: "[ticket] could not look which cards stand still",
});

export const StillSweep = { sweep };
