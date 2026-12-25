import { ProjectProposals } from "~~/server/utils/project/proposal";
import { Param, route } from "~~/server/utils/route";

export default route({ id: Param }, ({ id, event }): void => {
  ProjectProposals.stop(id);
  setResponseStatus(event, 204);
});
