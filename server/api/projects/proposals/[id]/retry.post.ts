import { ProjectProposals } from "~~/server/utils/project-proposals";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { ProjectProposal } from "~~/shared/types/project-proposal";

export default defineEventHandler(async (event): Promise<ProjectProposal> => {
  const id = getRouterParam(event, "id") ?? "";
  try {
    return ProjectProposals.retry(id);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
