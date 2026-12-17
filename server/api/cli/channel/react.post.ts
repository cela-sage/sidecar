import z from "zod";
import { ChannelCli } from "~~/server/utils/channel/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { CliReacted } from "~~/shared/types/channel";

const Body = ChannelCli.Asked.extend({
  post: z.string().min(1),
  emoji: z.string().min(1),
  remove: z.boolean().optional(),
});

export default defineEventHandler(async (event): Promise<CliReacted> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await ChannelCli.react(asked).catch(TaskRoute.refused);
});
