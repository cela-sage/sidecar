import { ChannelCli } from "~~/server/utils/channels/cli";
import { Faces } from "~~/server/utils/sessions/faces";
import { TeamBoards } from "~~/server/utils/sessions/team-boards";
import { TaskFiles } from "~~/server/utils/tasks/file";
import type { TeamBoard } from "~~/shared/types/turn";

export default defineEventHandler(
  async (event): Promise<{ board: TeamBoard; names: Record<string, string> }> => {
    const { given, session } = await readValidatedBody(event, (raw) => ChannelCli.Asked.parse(raw));
    const { slug } = TaskFiles.open(given, session || undefined);
    return {
      board: TeamBoards.of(slug),
      names: Object.fromEntries([...Faces.all()].map(([key, { name }]) => [key, name])),
    };
  },
);
