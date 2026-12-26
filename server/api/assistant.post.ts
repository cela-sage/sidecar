import z from "zod";
import { ProjectLeads } from "~~/server/utils/project/lead";
import { ChatAsked } from "~~/server/utils/notice/asked";
import { ownRoute } from "~~/server/utils/route";
import type { Started } from "~~/shared/types/conversation/spawn";

const Body = z.object({
  text: z.string().trim().min(1),
  slug: z.string().min(1).optional(),
  project: z.string().min(1).optional(),
});

export default ownRoute({ body: Body }, async ({ body }): Promise<Started> => {
  const started = await ProjectLeads.start(body);
  if (started.started && started.key) ChatAsked.put(started.key);
  return started;
});
