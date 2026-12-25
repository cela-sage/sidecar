import z from "zod";
import { Spawn } from "~~/server/utils/conversation/process/spawn";
import { ownRoute } from "~~/server/utils/route";
import type { Spawned, SpawnRequest } from "~~/shared/types/conversation/spawn";
import { Voices } from "~~/shared/utils/project";

const Body = z.object({
  text: z.string().optional(),
  isNew: z.literal(true).optional(),
  slug: z.string().min(1).optional(),
  project: z.string().min(1).optional(),
  name: z.string().min(1).optional(),
  voice: Voices.Picked.optional(),
}) satisfies z.ZodType<SpawnRequest>;

export default ownRoute({ body: Body }, ({ body }): Promise<Spawned> => Spawn.start(body));
