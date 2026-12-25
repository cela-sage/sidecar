import { ProjectLogo } from "~~/server/utils/project/logo";
import { route } from "~~/server/utils/route";

export default route({ body: ProjectLogo.Asked }, async ({ body: { folders } }): Promise<{ path?: string }> => ({
  path: await ProjectLogo.near(folders),
}));
