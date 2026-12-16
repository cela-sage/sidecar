import { Channels } from "~~/server/utils/channel/post";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Killed } from "~~/shared/types/channel";

export default defineEventHandler(async (event): Promise<Killed> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  return await Channels.kill({ given: file.slug, by: "YOU" }).catch(TaskRoute.refused);
});
