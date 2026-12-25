import { ProjectProposals } from "~~/server/utils/project/proposal";
import { route } from "~~/server/utils/route";
import type { ProjectProposal } from "~~/shared/types/project";

export default route({ body: ProjectProposals.Asked }, ({ body }): ProjectProposal => ProjectProposals.start(body));
