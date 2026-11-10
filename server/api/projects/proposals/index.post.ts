import { ProjectProposals } from "~~/server/utils/project-proposals";
import type { ProjectProposal } from "~~/shared/types/project-proposal";

export default defineEventHandler(async (event): Promise<ProjectProposal> => {
  const asked = await readValidatedBody(event, (raw) => ProjectProposals.Asked.parse(raw));
  return ProjectProposals.start(asked);
});
