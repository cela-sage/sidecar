import z from "zod";
import { Refusal } from "~~/lib/sidecar/refusal";
import { ProjectProposals } from "~~/server/utils/project-proposals";
import { ProjectOnboard } from "~~/server/utils/project-proposals/onboard";
import { Projects } from "~~/server/utils/projects";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { OnboardReport, ProjectProposal } from "~~/shared/types/project-proposal";

const Body = z.object({
  session: z.string(),
  project: z.string().min(1),
  told: z.string().optional(),
  id: z.string().min(1).optional(),
  isApplied: z.boolean().optional(),
});

type Reply = { proposal: ProjectProposal } | { report: OnboardReport };

export default defineEventHandler(async (event): Promise<Reply> => {
  const { session, project: given, told, id, isApplied } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await Promise.resolve()
    .then((): Reply => {
      const caller = ProjectOnboard.authorised(session, told);
      const project = Projects.named(given);
      if (!project) throw new Refusal(`no project '${given}'`, 2);
      if (id && isApplied) return { report: ProjectOnboard.apply({ id, project, caller, ...(told ? { told } : {}) }) };
      return { proposal: id ? ProjectProposals.of(id) : ProjectProposals.onboard(project) };
    })
    .catch(TaskRoute.refused);
});
