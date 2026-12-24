import z from "zod";
import { Desk } from "~~/server/utils/desk";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Projects } from "~~/server/utils/project";
import { liveSessions } from "~~/server/utils/conversation/list";
import { Places } from "~~/server/utils/team/place";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { Roles } from "~~/server/utils/conversation/process/role";
import { Domains } from "~~/server/utils/project/domain";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { LeadJoined } from "~~/shared/types/desk";
import type { Seat } from "~~/shared/types/conversation/status";
import { Workstreams } from "~~/shared/utils/workstream/name";

const Body = z.object({ key: z.string().toLowerCase().refine(isKey, "a session's 8-hex key") });

export default defineEventHandler(async (event): Promise<LeadJoined> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const { key } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const project = Projects.list().find((one) => one.key === file.task.project);
  if (!project || Workstreams.isArchived(file.task.state))
    throw createError({
      statusCode: 409,
      statusMessage: "refused",
      message: `${file.slug} takes no Individual Contributor now`,
    });
  let seat: Seat;
  try {
    Domains.demand(file);
    seat = Places.seatOf({ where: file, agent: Roles.agentOf("IC") });
  } catch (error) {
    return TaskRoute.refused(error);
  }
  const session = liveSessions({ key }).find((one) => one.key === key);
  if (!session) throw createError({ statusCode: 404, statusMessage: "no such conversation" });
  const title = session.name || session.cwd.split("/").filter(Boolean).at(-1) || key;
  Places.sit({ key, seat });
  Desk.lead({ file, project, key, title });
  return { key, title };
});
