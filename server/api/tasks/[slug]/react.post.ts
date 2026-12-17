import z from "zod";
import { Channels } from "~~/server/utils/channel/post";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { ChannelPost } from "~~/shared/types/channel";

const Body = z.object({
  post: z.string().min(1),
  emoji: z.string().min(1),
  remove: z.boolean().optional(),
});

export default defineEventHandler(async (event): Promise<ChannelPost> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const { post, emoji, remove } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const author = { by: "YOU", who: "YOU" } as const;
  const done = await Channels.react({
    given: file.slug,
    author,
    post,
    emoji,
    isFromPage: true,
    ...(remove ? { remove } : {}),
  }).catch(TaskRoute.refused);
  return done.post;
});
