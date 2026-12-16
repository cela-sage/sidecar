import { Channels } from "~~/server/utils/channel/post";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Channel } from "~~/shared/types/channel";

export default defineEventHandler(async (event): Promise<Channel> => {
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  try {
    return Channels.read(file.slug);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
