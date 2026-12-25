import z from "zod";
import { Channels } from "~~/server/utils/channel/post";
import { ownRoute, Param, SessionKey } from "~~/server/utils/route";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Resumed } from "~~/shared/types/channel";

const Body = z.object({ keys: z.array(SessionKey).min(1) });

export default ownRoute({ slug: Param, body: Body }, async ({ slug, body: { keys } }): Promise<Resumed> => {
  const file = await TaskRoute.task(slug);
  return Channels.resume({ given: file.slug, by: "YOU", keys });
});
