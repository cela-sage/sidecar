import { liveSessions } from "~~/server/utils/sessions";
import { FreeWork } from "~~/server/utils/sessions/free-work";
import { isKey } from "~~/server/utils/sessions/paths";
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
