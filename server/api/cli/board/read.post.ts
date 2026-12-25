import { ChannelCli } from "~~/server/utils/channel/cli";
import { Faces } from "~~/server/utils/conversation/list/avatar";
import { route } from "~~/server/utils/route";
import { TeamBoards } from "~~/server/utils/team/board";
import { TaskFiles } from "~~/server/utils/workstream/file";
import type { DomainBoard, TeamBoard } from "~~/shared/types/board";
import { Workstreams } from "~~/shared/utils/workstream/name";

interface BoardReply {
  board?: TeamBoard;
  domain?: DomainBoard;
  names: Record<string, string>;
}

export default route({ body: ChannelCli.Asked }, ({ body: { given, session } }): BoardReply => {
  const { slug, task } = TaskFiles.open(given, session || undefined);
  const names = Faces.names();
  return Workstreams.isDomain(task)
    ? { domain: TeamBoards.domainOf(slug), names }
    : { board: TeamBoards.of(slug), names };
});
