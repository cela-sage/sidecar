import z from "zod";
import { ChannelCli } from "~~/server/utils/channel/cli";
import { route } from "~~/server/utils/route";
import type { CliTold } from "~~/shared/types/channel";

const Body = ChannelCli.Asked.extend({ posts: z.array(z.string().min(1)).min(1) });

export default route({ body: Body }, ({ body }): CliTold => ChannelCli.withdraw(body));
