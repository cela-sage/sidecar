import z from "zod";
import { Channels } from "~~/server/utils/channels";
import { OwnPage } from "~~/server/utils/own-page";
import { isKey } from "~~/server/utils/sessions/paths";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { Confirmed } from "~~/shared/types/channel";

const Body = z.object({ key: z.string().toLowerCase().refine(isKey, "a session's 8-hex key") });

export default defineEventHandler(async (event): Promise<Confirmed> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const { key } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await Channels.confirm({ given: file.slug, key, author: { by: "YOU", who: "YOU" } }).catch(TaskRoute.refused);
});
