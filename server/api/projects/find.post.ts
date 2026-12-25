import { ProjectFind } from "~~/server/utils/project/find";
import { route } from "~~/server/utils/route";

export default route({ body: ProjectFind.Asked }, ({ body }): { path: string } => ({
  path: ProjectFind.near(body),
}));
