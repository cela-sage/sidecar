import z from "zod";
import { route } from "~~/server/utils/route";
import type { LaneFiled } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TicketCli } from "~~/server/utils/ticket/cli";
import { Priority, TicketLabel } from "~~/shared/types/workstream/state";

const Body = LaneCli.OnTask.extend({
  label: z.enum(TicketLabel).optional(),
  priority: z.enum(Priority).optional(),
  team: z.string().min(1).optional(),
});

export default route({ body: Body }, ({ body }): Promise<LaneFiled> => TicketCli.set(body));
