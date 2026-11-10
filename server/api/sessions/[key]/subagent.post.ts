import { liveSessions } from "~~/server/utils/sessions";
import { FreeWork } from "~~/server/utils/sessions/free-work";
import { isKey } from "~~/server/utils/sessions/paths";
import { Teams } from "~~/server/utils/tasks/teams";
import { Titles } from "~~/shared/utils/titles";

export default defineEventHandler((event): { heard: boolean } => {
  const key = getRouterParam(event, "key") || "";
  const name = isKey(key) ? liveSessions({ scope: "live", key }).find((one) => one.key === key)?.name : undefined;
  if (!name) return { heard: false };
  const { project, domain } = Teams.inside(name)?.task ?? {};
  FreeWork.add(project && domain ? `${project}-${domain}` : (Titles.parse(name)?.token ?? "unknown"));
  return { heard: true };
});
