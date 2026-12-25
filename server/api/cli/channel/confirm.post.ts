import z from "zod";
import { ChannelCli } from "~~/server/utils/channel/cli";
import { route } from "~~/server/utils/route";
import type { CliConfirmed } from "~~/shared/types/channel";

const Body = ChannelCli.Asked.extend({ named: z.string() });

export default route({ body: Body }, ({ body }): Promise<CliConfirmed> => ChannelCli.confirm(body));
