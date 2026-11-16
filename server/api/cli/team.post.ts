import z from "zod";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { Dismissal, type Dismissed } from "~~/server/utils/tasks/dismissal/run";
import { TaskRoute } from "~~/server/utils/tasks/route";
import { TeamRaise, type TeamAsk } from "~~/server/utils/tasks/team-raise";

const Raised = z.intersection(
  z.discriminatedUnion("verb", [
    z.object({ verb: z.literal("new"), name: z.string(), domain: z.string().min(1), scope: z.string() }),
    z.object({ verb: z.literal("rename"), slug: z.string().min(1), name: z.string() }),
    z.object({ verb: z.literal("move"), slug: z.string().min(1), domain: z.string().min(1) }),
  ]) satisfies z.ZodType<TeamAsk>,
  LaneCli.Asked.extend({ project: z.string().optional() }),
);

const Dismiss = Dismissal.Body.extend({ verb: z.literal("dismiss") });

const Body = z.union([Dismiss, Raised]);

export default defineEventHandler(async (event): Promise<Dismissed> => {
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  if (body.verb !== "dismiss") {
    const { session, project, ...ask } = body;
    return await TeamRaise.run({ ask, session, project }).catch(TaskRoute.refused);
  }
  const { session, targets, project, reason } = body;
  return await Dismissal.run({ target: "team", given: targets, project, reason }, session).catch(TaskRoute.refused);
});
