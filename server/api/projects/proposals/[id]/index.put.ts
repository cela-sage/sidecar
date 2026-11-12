import { ProjectProposals } from "~~/server/utils/project-proposals";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { ProjectProposal } from "~~/shared/types/project-proposal";

export default defineEventHandler(async (event): Promise<ProjectProposal> => {
  const id = getRouterParam(event, "id") ?? "";
  const asked = await readValidatedBody(event, (raw) => ProjectProposals.Asked.parse(raw));
  try {
    return ProjectProposals.readAgain(id, asked);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
