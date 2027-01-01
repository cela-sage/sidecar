import { ProjectScan } from "~~/server/utils/project/folder/scan";
import { route } from "~~/server/utils/route";
import type { FolderScan } from "~~/shared/types/project";

export default route({ body: ProjectScan.Asked }, ({ body }): Promise<FolderScan[]> => ProjectScan.of(body));
