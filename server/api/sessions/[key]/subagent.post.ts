import { liveSessions } from "~~/server/utils/conversation/list";
import { FreeWork } from "~~/server/utils/board/free-work";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { Teams } from "~~/server/utils/tasks/teams";

export default defineEventHandler((event): { heard: boolean } => {
  const key = getRouterParam(event, "key") || "";
  const session = isKey(key) ? liveSessions({ scope: "live", key }).find((one) => one.key === key) : undefined;
  if (!session) return { heard: false };
  const { seat } = session;
  const { project, domain } = Teams.inside(seat)?.task ?? {};
  FreeWork.add(project && domain ? `${project}-${domain}` : (seat?.project ?? "unknown"));
  return { heard: true };
});
