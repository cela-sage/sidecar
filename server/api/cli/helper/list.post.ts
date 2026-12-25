import z from "zod";
import { HelperStore } from "~~/server/utils/helper/store";
import { TaskCaller } from "~~/server/utils/workstream/caller";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Helper } from "~~/shared/types/helper";

const Body = z.object({ session: z.string() });

export default defineEventHandler(async (event): Promise<Helper[]> => {
  const { session } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    const project = TaskCaller.seatedOf(TaskCaller.of(session));
    return HelperStore.all().filter((one) => !project || one.project === project);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
