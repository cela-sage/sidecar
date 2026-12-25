import z from "zod";
import { Channels } from "~~/server/utils/channel/post";
import { ownRoute, Param, SessionKey } from "~~/server/utils/route";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Confirmed } from "~~/shared/types/channel";

const Body = z.object({ key: SessionKey });

export default ownRoute({ slug: Param, body: Body }, async ({ slug, body: { key } }): Promise<Confirmed> => {
  const file = await TaskRoute.task(slug);
  return Channels.confirm({ given: file.slug, key, author: { by: "YOU", who: "YOU" } });
});
