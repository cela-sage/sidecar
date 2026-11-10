import z from "zod";
import { ChannelCli } from "~~/server/utils/channels/cli";
import { TeamBoards } from "~~/server/utils/sessions/team-boards";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { BoardItem } from "~~/shared/types/turn";

const Body = ChannelCli.Asked.extend({ id: z.string().regex(/^\d+$/).optional() });

export default defineEventHandler(async (event): Promise<{ slug: string; item: BoardItem }> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await TeamBoards.claim(asked).catch(TaskRoute.refused);
});
