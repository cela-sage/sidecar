import z from "zod";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { RelayCli } from "~~/server/utils/conversation/reach/relay";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { RelayOutcome } from "~~/shared/types/conversation/relay";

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
