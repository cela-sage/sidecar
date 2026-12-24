import z from "zod";
import { ChannelCli } from "~~/server/utils/channel/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { CliPosted } from "~~/shared/types/channel";

const Body = ChannelCli.Asked.extend({
  text: z.string(),
  thread: z.string().min(1).optional(),
  broadcast: z.boolean().optional(),
  finished: z.boolean().optional(),
  options: z.array(z.string().min(1)).optional(),
});

export default defineEventHandler(async (event): Promise<CliPosted> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await ChannelCli.post(asked).catch(TaskRoute.refused);
});
