import z from "zod";
import { Refusal } from "~~/lib/sidecar/refusal";
import { ProjectProposals } from "~~/server/utils/project-proposals";
import { ProjectOnboard } from "~~/server/utils/project-proposals/onboard";
import { Projects } from "~~/server/utils/projects";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { OnboardReport, ProjectProposal } from "~~/shared/types/project-proposal";

const Body = ProjectOnboard.Edits.extend({ id: z.string().min(1).optional() });

export default defineEventHandler(async (event): Promise<ProjectProposal | OnboardReport> => {
  const key = getRouterParam(event, "key") ?? "";
  const { id, ...edits } = await readValidatedBody(event, (raw) => Body.parse(raw ?? {}));
  return await Promise.resolve()
    .then(() => {
      const project = Projects.named(key);
      if (!project) throw new Refusal(`no project '${key}'`, 2);
      return id ? ProjectOnboard.apply({ id, project, caller: { who: "YOU" }, edits }) : ProjectProposals.onboard(project);
    })
    .catch(TaskRoute.refused);
});
