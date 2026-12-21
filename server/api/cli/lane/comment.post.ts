import z from "zod";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { TicketCli } from "~~/server/utils/ticket/cli";
import { CommentKind, type TicketComment } from "~~/shared/types/ticket";

const Body = LaneCli.OnTask.extend({
  text: z.string().optional(),
  kind: z.enum(CommentKind).optional(),
  attach: z.array(z.string().min(1)).optional(),
});

export default defineEventHandler(async (event): Promise<{ comments: TicketComment[] }> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await TicketCli.comment(asked).catch(TaskRoute.refused);
});
