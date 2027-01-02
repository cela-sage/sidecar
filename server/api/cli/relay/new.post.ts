import z from "zod";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { NewAgent, type AgentStarted } from "~~/server/utils/conversation/assignment/new-agent";
import { NextJob } from "~~/server/utils/conversation/assignment/next-job";
import { route } from "~~/server/utils/route";
import { RelaySaid } from "~~/server/utils/tool/relay";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.Asked.extend({
  text: z.string().min(1),
  to: z.string().min(1).optional(),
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

const start = ({ session, to, ...asked }: z.infer<typeof Body>): Promise<AgentStarted> => {
  const me = keyOf(session);
  return to ? NextJob.start({ me, to, ...asked }) : NewAgent.start({ me, ...asked });
};

export default route({ body: Body }, async ({ body }): Promise<{ said: string }> => ({
  said: RelaySaid.started(await start(body)),
}));
