import z from "zod";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { TaskRoute } from "~~/server/utils/tasks/route";
import { TeamRaise, type TeamAsk, type TeamDone } from "~~/server/utils/tasks/team-raise";

const Ask = z.discriminatedUnion("verb", [
  z.object({ verb: z.literal("new"), name: z.string(), domain: z.string().min(1) }),
  z.object({ verb: z.literal("rename"), slug: z.string().min(1), name: z.string() }),
  z.object({ verb: z.literal("dismiss"), slug: z.string().min(1) }),
  z.object({ verb: z.literal("move"), slug: z.string().min(1), domain: z.string().min(1) }),
]) satisfies z.ZodType<TeamAsk>;

const Body = z.intersection(Ask, LaneCli.Asked);

export default defineEventHandler(async (event): Promise<TeamDone> => {
  const { session, ...ask } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await TeamRaise.run(ask, session).catch(TaskRoute.refused);
});
