import z from "zod";
import { Refusal } from "~~/lib/refusal";
import { ProjectProposals } from "~~/server/utils/project/proposal";
import { ProjectOnboard } from "~~/server/utils/project/proposal/onboard";
import { Projects } from "~~/server/utils/project";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { OnboardReport, ProjectProposal } from "~~/shared/types/project";

const Body = ProjectOnboard.Edits.extend({ id: z.string().min(1).optional() });

export default defineEventHandler(async (event): Promise<ProjectProposal | OnboardReport> => {
  const key = getRouterParam(event, "key") ?? "";
  const { id, ...edits } = await readValidatedBody(event, (raw) => Body.parse(raw ?? {}));
  try {
    const project = Projects.named(key);
    if (!project) throw new Refusal(`no project '${key}'`, 2);
    return id
      ? ProjectOnboard.apply({ id, project, caller: { who: "YOU" }, edits })
      : ProjectProposals.onboard(project);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
