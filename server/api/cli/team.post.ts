import z from "zod";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { Dismissal, type Dismissed } from "~~/server/utils/tasks/dismissal/run";
import { TaskRoute } from "~~/server/utils/tasks/route";
import { TeamRaise, type TeamAsk } from "~~/server/utils/tasks/team-raise";

const Raised = z.discriminatedUnion("verb", [
  z.object({ verb: z.literal("new"), name: z.string(), domain: z.string().min(1) }),
  z.object({ verb: z.literal("rename"), slug: z.string().min(1), name: z.string() }),
  z.object({ verb: z.literal("move"), slug: z.string().min(1), domain: z.string().min(1) }),
]) satisfies z.ZodType<TeamAsk>;

const Dismiss = z.object({ verb: z.literal("dismiss"), slug: z.string().min(1), project: z.string().optional() });

const Body = z.intersection(z.union([Raised, Dismiss]), LaneCli.Asked);

export default defineEventHandler(async (event): Promise<Dismissed> => {
  const { session, ...ask } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const done =
    ask.verb === "dismiss"
      ? Dismissal.run({ target: "team", given: ask.slug, project: ask.project }, session)
      : TeamRaise.run(ask, session);
  return await done.catch(TaskRoute.refused);
});
