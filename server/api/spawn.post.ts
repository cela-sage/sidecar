import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Spawn } from "~~/server/utils/conversation/process/spawn";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Spawned, SpawnRequest } from "~~/shared/types/conversation/spawn";
import { Voices } from "~~/shared/utils/project";

const Body = z.object({
  text: z.string(),
  slug: z.string().min(1).optional(),
  project: z.string().min(1).optional(),
  name: z.string().min(1).optional(),
  voice: Voices.Picked.optional(),
}) satisfies z.ZodType<SpawnRequest>;

export default defineEventHandler(async (event): Promise<Spawned> => {
  OwnPage.demand(event);
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  return Spawn.start(body).catch(TaskRoute.refused);
});
