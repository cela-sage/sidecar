import z from "zod";
import type { DomainsListed } from "~~/lib/sidecar/lane";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { TaskRoute } from "~~/server/utils/tasks/route";

const Body = z.object({ project: z.string().min(1) });

export default defineEventHandler(async (event): Promise<DomainsListed> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.listDomains(asked).catch(TaskRoute.refused);
});
