import { ProjectChange } from "~~/server/utils/project/change";
import { slowRoute } from "~~/server/utils/route";
import type { Project } from "~~/shared/types/workstream/state";

export default slowRoute({ body: ProjectChange.Body }, ({ body }): Promise<Project> => ProjectChange.change(body));
