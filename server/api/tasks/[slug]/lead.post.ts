import z from "zod";
import { Refusal } from "~~/lib/refusal";
import { Desk } from "~~/server/utils/desk";
import { Projects } from "~~/server/utils/project";
import { liveSessions } from "~~/server/utils/conversation/list";
import { Places } from "~~/server/utils/team/place";
import { Roles } from "~~/server/utils/conversation/process/role";
import { Domains } from "~~/server/utils/project/domain";
import { ownRoute, Param, SessionKey } from "~~/server/utils/route";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { LeadJoined } from "~~/shared/types/desk";
import { Workstreams } from "~~/shared/utils/workstream/name";

const Body = z.object({ key: SessionKey });

export default ownRoute({ slug: Param, body: Body }, async ({ slug, body: { key } }): Promise<LeadJoined> => {
  const file = await TaskRoute.task(slug);
  const project = Projects.list().find((one) => one.key === file.task.project);
  if (!project || Workstreams.isArchived(file.task.state))
    throw new Refusal(`${file.slug} takes no Individual Contributor now`);
  Domains.demand(file);
  const seat = Places.seatOf({ where: file, agent: Roles.agentOf("IC") });
  const session = liveSessions({ key }).find((one) => one.key === key);
  if (!session) throw createError({ statusCode: 404, statusMessage: "no such conversation" });
  const title = session.name || session.cwd.split("/").filter(Boolean).at(-1) || key;
  Places.sit({ key, seat });
  Desk.lead({ file, project, key, title });
  return { key, title };
});
