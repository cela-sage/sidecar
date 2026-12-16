import z from "zod";
import { Brief } from "~~/server/utils/brief";
import { TaskCaller } from "~~/server/utils/workstream/caller";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Brief as BriefShape } from "~~/shared/types/brief";

const Body = z.object({ session: z.string(), since: z.iso.date().optional() });

export default defineEventHandler(async (event): Promise<BriefShape> => {
  const { session, since } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const ask = async (): Promise<BriefShape> => {
    const reader = TaskCaller.of(session).key;
    return Brief.of({ ...(since ? { since } : {}), ...(reader ? { reader } : {}) });
  };
  return await ask().catch(TaskRoute.refused);
});
