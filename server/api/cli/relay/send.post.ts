import z from "zod";
import { keyOf } from "~~/server/utils/sessions/paths";
import { RelayCli } from "~~/server/utils/sessions/relay-cli";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { RelayOutcome } from "~~/shared/types/relay";

const Body = LaneCli.Asked.extend({
  who: z.string(),
  text: z.string(),
  slug: z.string().min(1).optional(),
  isSelf: z.boolean().optional(),
});

export default defineEventHandler(async (event): Promise<RelayOutcome> => {
  const { session, ...asked } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await RelayCli.send({ me: keyOf(session), ...asked }).catch(TaskRoute.refused);
});
