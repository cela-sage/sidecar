import { ProjectProposals } from "~~/server/utils/project/proposal";
import { Param, route } from "~~/server/utils/route";
import type { ProjectProposal } from "~~/shared/types/project";

export default route({ id: Param, body: ProjectProposals.Asked }, ({ id, body }): ProjectProposal =>
  ProjectProposals.readAgain(id, body),
);
