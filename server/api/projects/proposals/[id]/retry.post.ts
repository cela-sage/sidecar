import { ProjectProposals } from "~~/server/utils/project/proposal";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { ProjectProposal } from "~~/shared/types/project";

export default defineEventHandler(async (event): Promise<ProjectProposal> => {
  const id = getRouterParam(event, "id") ?? "";
  try {
    return ProjectProposals.retry(id);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
