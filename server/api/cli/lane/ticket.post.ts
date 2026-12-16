import z from "zod";
import type { LaneFiled } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketCli } from "~~/server/utils/ticket/cli";
import { Priority, TicketLabel } from "~~/shared/types/workstream/state";

const Body = LaneCli.OnTask.extend({
  label: z.enum(TicketLabel).optional(),
  priority: z.enum(Priority).optional(),
  bug: z.boolean().optional(),
  team: z.string().min(1).optional(),
});

export default defineEventHandler(async (event): Promise<LaneFiled> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await TicketCli.set(asked).catch(TaskRoute.refused);
});
