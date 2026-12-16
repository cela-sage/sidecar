import { ProjectProposals } from "~~/server/utils/project/proposal";
import type { ProjectProposal } from "~~/shared/types/project";

export default defineEventHandler(async (event): Promise<ProjectProposal> => {
  const asked = await readValidatedBody(event, (raw) => ProjectProposals.Asked.parse(raw));
  return ProjectProposals.start(asked);
});
