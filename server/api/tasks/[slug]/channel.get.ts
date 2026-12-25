import { Channels } from "~~/server/utils/channel/post";
import { Param, route } from "~~/server/utils/route";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Channel } from "~~/shared/types/channel";

export default route({ slug: Param }, async ({ slug }): Promise<Channel> => {
  const file = await TaskRoute.task(slug);
  return Channels.read(file.slug);
});
