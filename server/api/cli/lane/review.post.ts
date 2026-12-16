import z from "zod";
import type { LaneFiled } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketCli } from "~~/server/utils/ticket/cli";
import { ReviewVerdict } from "~~/shared/types/workstream/history";

const Body = LaneCli.OnTask.extend({
  verdict: z.enum(ReviewVerdict),
  note: z.string().optional(),
});

export default defineEventHandler(async (event): Promise<LaneFiled> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await TicketCli.review(asked).catch(TaskRoute.refused);
});
