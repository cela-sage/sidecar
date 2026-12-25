import z from "zod";
import { Channels } from "~~/server/utils/channel";
import { Param, ownRoute } from "~~/server/utils/route";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { ChannelPost } from "~~/shared/types/channel";
import { filled } from "~~/shared/utils/filled";

const Body = z.object({
  post: z.string().min(1),
  emoji: z.string().min(1),
  remove: z.boolean().optional(),
});

export default ownRoute({ slug: Param, body: Body }, async ({ slug, body }): Promise<ChannelPost> => {
  const { post, emoji, remove } = body;
  const file = await TaskRoute.task(slug);
  const author = { by: "YOU", who: "YOU" } as const;
  const done = await Channels.react({
    given: file.slug,
    author,
    post,
    emoji,
    isFromPage: true,
    ...filled({ remove }),
  });
  return done.post;
});
