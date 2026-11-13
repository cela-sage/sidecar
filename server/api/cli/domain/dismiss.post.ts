import z from "zod";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { Dismissal, type Dismissed } from "~~/server/utils/tasks/dismissal/run";
import { TaskRoute } from "~~/server/utils/tasks/route";

const Body = LaneCli.OnTask.extend({ project: z.string().optional() });

export default defineEventHandler(async (event): Promise<Dismissed> => {
  const { session, given, project } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await Dismissal.run({ target: "domain", given, project }, session).catch(TaskRoute.refused);
});
