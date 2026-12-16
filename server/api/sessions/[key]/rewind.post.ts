import z from "zod";
import { Rewind } from "~~/server/utils/conversation/process/rewind";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = z.object({ id: z.string().min(1) });

export default defineEventHandler(async (event): Promise<{ key: string }> => {
  const key = getRouterParam(event, "key") || "";
  const { id } = await readValidatedBody(event, Body.parse);
  await Rewind.rewind({ key, id }).catch(TaskRoute.refused);
  return { key };
});
