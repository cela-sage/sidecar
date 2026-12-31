import z from "zod";
import { ChannelCli } from "~~/server/utils/channel/cli";
import { route } from "~~/server/utils/route";
import type { CliTold } from "~~/shared/types/channel";
import { Answer } from "~~/shared/types/question";

const Body = ChannelCli.Asked.extend({
  text: z.string(),
  thread: z.string().min(1).optional(),
  broadcast: z.boolean().optional(),
  finished: z.boolean().optional(),
  options: z.array(Answer).optional(),
});

export default route({ body: Body }, ({ body }): Promise<CliTold> => ChannelCli.post(body));
