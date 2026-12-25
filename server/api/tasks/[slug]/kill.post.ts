import { Channels } from "~~/server/utils/channel/post";
import { Param, ownRoute } from "~~/server/utils/route";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Killed } from "~~/shared/types/channel";

export default ownRoute({ slug: Param }, async ({ slug }): Promise<Killed> => {
  const file = await TaskRoute.task(slug);
  return Channels.kill({ given: file.slug, by: "YOU" });
});
