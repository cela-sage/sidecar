import z from "zod";
import { ChannelCli } from "~~/server/utils/channel/cli";
import { route } from "~~/server/utils/route";
import type { CliGuested } from "~~/shared/types/channel";

const Body = ChannelCli.Asked.extend({ named: z.string() });

export default route({ body: Body }, ({ body }): Promise<CliGuested> => ChannelCli.uninvite(body));
