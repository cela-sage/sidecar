import z from "zod";
import { Probes, type ProbeEnded } from "~~/server/utils/sessions/probes";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { TaskRoute } from "~~/server/utils/tasks/route";

const Body = LaneCli.Asked.extend({ dir: z.string().min(1) });

export default defineEventHandler(async (event): Promise<ProbeEnded> => {
  const { dir } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await Probes.end(dir).catch(TaskRoute.refused);
});
