import { ProjectProposals } from "~~/server/utils/project/proposal";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { ProjectProposal } from "~~/shared/types/project";

export default defineEventHandler(async (event): Promise<ProjectProposal> => {
  const id = getRouterParam(event, "id") ?? "";
  const asked = await readValidatedBody(event, (raw) => ProjectProposals.Told.parse(raw));
  try {
    return ProjectProposals.ask(id, asked);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
