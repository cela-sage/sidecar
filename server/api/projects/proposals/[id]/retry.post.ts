import { ProjectProposals } from "~~/server/utils/project/proposal";
import { Param, route } from "~~/server/utils/route";
import type { ProjectProposal } from "~~/shared/types/project";

export default route({ id: Param }, ({ id }): ProjectProposal => ProjectProposals.retry(id));
