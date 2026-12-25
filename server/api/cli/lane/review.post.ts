import z from "zod";
import { route } from "~~/server/utils/route";
import type { LaneFiled } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TicketCli } from "~~/server/utils/ticket/cli";
import { ReviewVerdict } from "~~/shared/types/workstream/history";

const Body = LaneCli.OnTask.extend({
  verdict: z.enum(ReviewVerdict),
  note: z.string().optional(),
});

export default route({ body: Body }, ({ body }): Promise<LaneFiled> => TicketCli.review(body));
