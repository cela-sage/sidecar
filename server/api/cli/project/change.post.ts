import { ProjectChange } from "~~/server/utils/project/change";
import { route } from "~~/server/utils/route";
import type { Project } from "~~/shared/types/workstream/state";

export default route({ body: ProjectChange.Body }, ({ body }): Promise<Project> => ProjectChange.change(body));
