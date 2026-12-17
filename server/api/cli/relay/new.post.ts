import z from "zod";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { RelayCli, type RelayStarted } from "~~/server/utils/conversation/reach/relay";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = LaneCli.Asked.extend({
  text: z.string().min(1),
  cwd: z.string().min(1).optional(),
  model: z.string().min(1).optional(),
  effort: z.string().min(1).optional(),
  agent: z.string().min(1).optional(),
  team: z.string().min(1).optional(),
  domain: z.string().min(1).optional(),
  ticket: z.string().min(1).optional(),
  isRaised: z.boolean().optional(),
  probe: z.string().min(1).optional(),
});

export default defineEventHandler(async (event): Promise<RelayStarted> => {
  const { session, ...asked } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await RelayCli.start({ me: keyOf(session), ...asked }).catch(TaskRoute.refused);
});
