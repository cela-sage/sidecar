import z from "zod";
import { ChannelCli } from "~~/server/utils/channel/cli";
import { route } from "~~/server/utils/route";
import type { CliTold } from "~~/shared/types/channel";

const Body = ChannelCli.Asked.extend({
  post: z.string().min(1),
  emoji: z.string().min(1),
  remove: z.boolean().optional(),
});

export default route({ body: Body }, ({ body }): Promise<CliTold> => ChannelCli.react(body));
