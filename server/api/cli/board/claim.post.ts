import z from "zod";
import { ChannelCli } from "~~/server/utils/channel/cli";
import { route } from "~~/server/utils/route";
import { TeamBoards } from "~~/server/utils/team/board";
import type { BoardItem } from "~~/shared/types/board";

const Body = ChannelCli.Asked.extend({ id: z.string().regex(/^\d+$/).optional() });

export default route({ body: Body }, ({ body }): Promise<{ slug: string; item: BoardItem }> => TeamBoards.claim(body));
