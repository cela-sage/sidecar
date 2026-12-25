import z from "zod";
import { Refusal } from "~~/lib/refusal";
import { Projects } from "~~/server/utils/project";
import { route } from "~~/server/utils/route";
import { RunConfigs } from "~~/server/utils/run/configs";
import type { RunGroup } from "~~/shared/types/run";

const Body = z.object({ project: z.string().min(1) });

export default route({ body: Body }, ({ body: { project: key } }): { groups: RunGroup[] } => {
  const project = Projects.find(key);
  if (!project) throw new Refusal(`sidecar run: no project '${key}'`);
  return { groups: RunConfigs.groupsOf(project) };
});
