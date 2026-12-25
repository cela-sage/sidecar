import z from "zod";
import { ChannelCli } from "~~/server/utils/channel/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { CliTold } from "~~/shared/types/channel";

const Body = ChannelCli.Asked.extend({
  upto: z.string().min(1).optional(),
  fresh: z.boolean().optional(),
  json: z.boolean().optional(),
});

export default defineEventHandler(async (event): Promise<CliTold> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await ChannelCli.read(asked).catch(TaskRoute.refused);
});
