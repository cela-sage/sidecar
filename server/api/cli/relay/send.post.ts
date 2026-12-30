import z from "zod";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { RelayCli } from "~~/server/utils/conversation/reach/relay";
import { route } from "~~/server/utils/route";
import { RelaySaid } from "~~/server/utils/tool/relay";
import { LaneCli } from "~~/server/utils/workstream/cli";
import type { RelayOutcome } from "~~/shared/types/conversation/relay";

const Body = LaneCli.Asked.extend({
  who: z.string(),
  text: z.string(),
  slug: z.string().min(1).optional(),
  isSelf: z.boolean().optional(),
  domain: z.string().min(1).optional(),
  project: z.string().min(1).optional(),
});

const send = ({ domain, project, session, ...asked }: z.infer<typeof Body>): Promise<RelayOutcome> => {
  const me = keyOf(session);
  if (project) return RelayCli.toProject({ me, project, ...asked });
  return domain ? RelayCli.toDomain({ me, domain, ...asked }) : RelayCli.send({ me, ...asked });
};

export default route({ body: Body }, async ({ body }): Promise<{ said: string }> => ({
  said: RelaySaid.sent(await send(body)),
}));
