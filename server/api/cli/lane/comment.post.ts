import z from "zod";
import { route } from "~~/server/utils/route";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TicketCli } from "~~/server/utils/ticket/cli";
import { CommentKind, type TicketComment } from "~~/shared/types/ticket";

const Body = LaneCli.OnTask.extend({
  text: z.string().optional(),
  kind: z.enum(CommentKind).optional(),
  attach: z.array(z.string().min(1)).optional(),
});

export default route({ body: Body }, ({ body }): Promise<{ comments: TicketComment[] }> => TicketCli.comment(body));
