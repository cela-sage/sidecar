import { ProjectEdit } from "~~/server/utils/project/edit";
import { Param, route } from "~~/server/utils/route";
import type { Project } from "~~/shared/types/workstream/state";

export default route({ key: Param, body: ProjectEdit.Whole }, ({ key, body }): Project =>
  ProjectEdit.replace(key, body),
);
