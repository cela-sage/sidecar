import z from "zod";
import { ChannelCli } from "~~/server/utils/channel/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { CliRead } from "~~/shared/types/channel";

const Body = ChannelCli.Asked.extend({
  upto: z.string().min(1).optional(),
  fresh: z.boolean().optional(),
});

export default defineEventHandler(async (event): Promise<CliRead> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await ChannelCli.read(asked).catch(TaskRoute.refused);
});
