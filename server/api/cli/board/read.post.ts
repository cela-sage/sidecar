import { ChannelCli } from "~~/server/utils/channels/cli";
import { Faces } from "~~/server/utils/sessions/faces";
import { TeamBoards } from "~~/server/utils/sessions/team-boards";
import { TaskFiles } from "~~/server/utils/tasks/file";
import type { DomainBoard, TeamBoard } from "~~/shared/types/turn";
import { Workstreams } from "~~/shared/utils/workstream";

interface BoardReply {
  board?: TeamBoard;
  domain?: DomainBoard;
  names: Record<string, string>;
}

export default defineEventHandler(async (event): Promise<BoardReply> => {
  const { given, session } = await readValidatedBody(event, (raw) => ChannelCli.Asked.parse(raw));
  const { slug, task } = TaskFiles.open(given, session || undefined);
  const names = Object.fromEntries([...Faces.all()].map(([key, { name }]) => [key, name]));
  return Workstreams.isDomain(task)
    ? { domain: TeamBoards.domainOf(slug), names }
    : { board: TeamBoards.of(slug), names };
});
