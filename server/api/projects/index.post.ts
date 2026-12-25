import { ProjectEdit, type ProjectCreated } from "~~/server/utils/project/edit";
import { route } from "~~/server/utils/route";

export default route({ body: ProjectEdit.Created }, ({ body }): ProjectCreated => ProjectEdit.create(body));
