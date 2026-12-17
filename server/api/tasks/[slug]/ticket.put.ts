import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { Tickets } from "~~/server/utils/ticket/fields";
import type { TaskChanged } from "~~/shared/types/desk";
import { Priority, TicketLabel } from "~~/shared/types/workstream/state";

const Body = z.object({
  label: z.enum(TicketLabel).optional(),
  priority: z.enum(Priority).optional(),
  bug: z.boolean().optional(),
  team: z.string().min(1).optional(),
});

export default defineEventHandler(async (event): Promise<TaskChanged> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const { label, priority, bug, team } = await readValidatedBody(event, (raw) => Body.parse(raw ?? {}));
  const set = {
    ...(label ? { label } : {}),
    ...(priority ? { priority } : {}),
    ...(typeof bug === "boolean" ? { bug } : {}),
    ...(team ? { team } : {}),
  };
  try {
    const next = Tickets.set({ given: file.slug, caller: { who: "YOU" }, set });
    return TaskRoute.changed(file.slug, {
      state: next.task.state,
      ...(next.task.project ? { project: next.task.project } : {}),
    });
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
