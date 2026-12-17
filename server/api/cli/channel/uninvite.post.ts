import z from "zod";
import { ChannelCli } from "~~/server/utils/channel/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { CliGuested } from "~~/shared/types/channel";

const Body = ChannelCli.Asked.extend({ named: z.string() });

export default defineEventHandler(async (event): Promise<CliGuested> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await ChannelCli.uninvite(asked).catch(TaskRoute.refused);
});
