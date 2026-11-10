import { ProjectProposals } from "~~/server/utils/project-proposals";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { ProjectProposal } from "~~/shared/types/project-proposal";

export default defineEventHandler(async (event): Promise<ProjectProposal> => {
  const id = getRouterParam(event, "id") ?? "";
  return await Promise.resolve()
    .then(() => ProjectProposals.retry(id))
    .catch(TaskRoute.refused);
});
