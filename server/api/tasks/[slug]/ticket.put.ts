import z from "zod";
import { Param, ownRoute } from "~~/server/utils/route";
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

export default ownRoute({ slug: Param, body: Body }, async ({ slug, body }): Promise<TaskChanged> => {
  const { label, priority, bug, team } = body;
  const file = await TaskRoute.task(slug);
  const set = {
    ...(label ? { label } : {}),
    ...(priority ? { priority } : {}),
    ...(typeof bug === "boolean" ? { bug } : {}),
    ...(team ? { team } : {}),
  };
  const next = Tickets.set({ given: file.slug, caller: { who: "YOU" }, set });
  return TaskRoute.changed(next);
});
