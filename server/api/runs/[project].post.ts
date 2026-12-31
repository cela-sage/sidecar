import z from "zod";
import { DockTabs } from "~~/server/utils/dock";
import { Projects } from "~~/server/utils/project";
import { Param, ownRoute } from "~~/server/utils/route";
import { RunConfigs } from "~~/server/utils/run/configs";
import type { DockTab } from "~~/shared/types/dock";
import { TerminalSize } from "~~/shared/types/terminal";

const Body = TerminalSize.extend({
  config: z.string().min(1),
});

export default ownRoute({ project: Param, body: Body }, ({ project: key, body }): Promise<DockTab> => {
  const project = Projects.find(key);
  const config = project && RunConfigs.find(project, body.config);
  if (!project || !config) throw createError({ statusCode: 404, statusMessage: "no such run configuration" });
  return DockTabs.run({ ...body, project: project.key, config });
});
