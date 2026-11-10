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
  domain: z.string().min(1).optional(),
});

export default defineEventHandler(async (event): Promise<RelayOutcome> => {
  const { session, domain, ...asked } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const me = keyOf(session);
  const sent = domain ? RelayCli.toDomain({ me, domain, ...asked }) : RelayCli.send({ me, ...asked });
  return await sent.catch(TaskRoute.refused);
});
