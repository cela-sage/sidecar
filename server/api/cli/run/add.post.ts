import z from "zod";
import { Projects } from "~~/server/utils/project";
import { RunRaise } from "~~/server/utils/run/raise";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = LaneCli.Asked.extend({
  project: z.string().min(1),
  name: z.string().min(1),
  command: z.string().min(1),
  folder: z.string().min(1).optional(),
  in: z.string().min(1).optional(),
});

export default defineEventHandler(async (event): Promise<{ said: string }> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  if (!Projects.find(asked.project))
    throw createError({
      statusCode: 409,
      statusMessage: "refused",
      message: `sidecar run: no project '${asked.project}'`,
    });
  return { said: await RunRaise.add(asked).catch(TaskRoute.refused) };
});
