import z from "zod";
import { ChannelCli } from "~~/server/utils/channel/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { CliConfirmed } from "~~/shared/types/channel";

const Body = ChannelCli.Asked.extend({ named: z.string() });

export default defineEventHandler(async (event): Promise<CliConfirmed> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await ChannelCli.confirm(asked).catch(TaskRoute.refused);
});
