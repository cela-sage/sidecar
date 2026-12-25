import z from "zod";
import { Channels } from "~~/server/utils/channel";
import { Param, ownRoute } from "~~/server/utils/route";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { ChannelPost } from "~~/shared/types/channel";
import { filled } from "~~/shared/utils/filled";

const Body = z.object({
  text: z.string().trim().min(1),
  thread: z.string().min(1).optional(),
  broadcast: z.boolean().optional(),
});

export default ownRoute({ slug: Param, body: Body }, async ({ slug, body }): Promise<ChannelPost> => {
  const { text, thread, broadcast } = body;
  const file = await TaskRoute.task(slug);
  const author = { by: "YOU", who: "YOU" } as const;
  return Channels.post({
    given: file.slug,
    author,
    text,
    isFromPage: true,
    ...filled({ thread, broadcast }),
  });
});
