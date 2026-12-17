import z from "zod";
import type { DomainsListed } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = z.object({ project: z.string().min(1) });

export default defineEventHandler(async (event): Promise<DomainsListed> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.listDomains(asked).catch(TaskRoute.refused);
});
