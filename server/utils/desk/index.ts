import { Threads } from "../../../lib/sidecar/threads.ts";
import type { DeskAsk } from "../../../shared/types/desk.ts";
import type { TaskFile } from "../../../shared/types/task.ts";
import { TaskLane } from "../tasks/lane.ts";
import { DeskHandoff } from "./handoff.ts";
import { DeskRoutes } from "./routes.ts";

const asks = (files: TaskFile[]): DeskAsk[] =>
  files.flatMap((file) =>
    TaskLane.asksOf(Threads.read(file.path).threads)
      .filter((one) => one.status !== "resolved")
      .map((one) => ({
        slug: file.slug,
        title: file.title,
        ...(file.task.project ? { project: file.task.project } : {}),
        thread: String(one.id),
        kind: one.ask.kind,
        question: String(one.body ?? ""),
        options: one.ask.options,
        ...(one.ask.from ? { from: one.ask.from } : {}),
        at: String(one.at),
      })),
  );

export const Desk = {
  asks,
  cancelHandoff: DeskHandoff.cancel,
  cancelLead: DeskHandoff.cancelLead,
  handOff: DeskHandoff.schedule,
  lead: DeskHandoff.lead,
  routes: DeskRoutes.of,
};
