import z from "zod";
import { Probes, type ProbeEnded } from "~~/server/utils/conversation/process/probe";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = LaneCli.Asked.extend({ dir: z.string().min(1) });

export default defineEventHandler(async (event): Promise<ProbeEnded> => {
  const { dir } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await Probes.end(dir).catch(TaskRoute.refused);
});
